// Page lives in <project>/web/, the backend writes to <project>/data/
const DATA_BASE = "../data/";
const pet3D = new SharkPet("pet-3d-canvas");

// ===== Thresholds: read from the senses config, NOT written here =====
// 1) ../data/thresholds.json  (written by run_all.sh, includes any value you changed when starting)
// 2) ../collector/config.env  (the senses file, parsed here as a fallback)
// 3) the defaults below, if neither file can be read
const TH = { cpu: 20, mem: 75, disk: 15, load: 1.5, temp: 75, files: 1200 };
const ENV_TO_TH = { TIRED_CPU: "cpu", FEVER_MEM: "mem", HUNGRY_DISK: "disk", TIRED_LOAD: "load", FEVER_TEMP: "temp", FEVER_FILES: "files" };

async function loadThresholds() {
  let src = null;
  try {
    const r = await fetch("../data/thresholds.json?t=" + Date.now());
    if (r.ok) src = await r.json();
  } catch (_) {}
  if (!src) {
    try {
      const r = await fetch("../collector/config.env?t=" + Date.now());
      if (r.ok) {
        src = {};
        (await r.text()).replace(/\r/g, "").split("\n").forEach((line) => {
          const m = line.match(/^\s*([A-Z_]+)="\$\{[A-Z_]+:-([^}]*)\}"/);
          if (m && ENV_TO_TH[m[1]]) src[ENV_TO_TH[m[1]]] = m[2];
        });
      }
    } catch (_) {}
  }
  if (src) {
    Object.keys(TH).forEach((k) => {
      const v = parseFloat(src[k]);
      if (!Number.isNaN(v)) TH[k] = v;
    });
  }
  Object.keys(TH).forEach((k) => { METRIC_META[k].threshold = TH[k]; });
  // update the little labels on the six cards
  const lab = { cpu: ">", mem: ">", disk: "<", load: ">", temp: ">", files: ">" };
  const unit = { cpu: "%", mem: "%", disk: "%", load: "", temp: "°C", files: "" };
  Object.keys(TH).forEach((k) => {
    const el = document.querySelector(`.metric-card[data-metric="${k}"] .m-thresh`);
    if (el) el.textContent = `${lab[k]}${TH[k]}${unit[k]}`;
  });
}

const METRIC_META = {
  cpu:   { label: "CPU Usage (%)",     idx: 2, threshold: TH.cpu,   unit: "%",  color: "#0284c7" },
  mem:   { label: "Memory Usage (%)",  idx: 3, threshold: TH.mem,   unit: "%",  color: "#7c3aed" },
  disk:  { label: "Free Disk (%)",     idx: 4, threshold: TH.disk,  unit: "%",  color: "#ea580c" },
  load:  { label: "Load Average (1m)", idx: 5, threshold: TH.load,  unit: "",   color: "#0d9488" },
  temp:  { label: "Temperature (°C)",  idx: 6, threshold: TH.temp,  unit: "°C", color: "#dc2626" },
  files: { label: "Open Files",        idx: 7, threshold: TH.files, unit: "",   color: "#2563eb" }
};

// ===== Night mode: from NIGHT_START:00 to NIGHT_END:00 (browser local time) Jeff sleeps and dreams =====
const NIGHT_START = 20;
const NIGHT_END = 6;

function clockIsNight() {
  const h = new Date().getHours();
  return h >= NIGHT_START || h < NIGHT_END;
}

// Starts automatic (follows the clock). The header button flips day <-> night by hand.
let nightOverride = null;                 // null = follow the clock, true/false = chosen with the button
function isNightNow() {
  return nightOverride === null ? clockIsNight() : nightOverride;
}

let selectedMetric = "cpu";
let lastHourRows = [];
let currentMood = "Happy";
// --- stability: a new mood must be seen for HOLD_POLLS polls in a row before Jeff switches (Scared is instant)
const HOLD_POLLS = 3;            // 3 polls x 5 s = 15 s
const SCARED_SECS = 20;          // a guard alert keeps Jeff scared for this long only
let pendingMood = null, pendingCount = 0;
const moodTransitions = [];

const soundBtn = document.getElementById("sound-toggle");
if (soundBtn) {
  soundBtn.addEventListener("click", (e) => {
    pet3D.soundEnabled = !pet3D.soundEnabled;
    e.target.textContent = pet3D.soundEnabled ? "🔊 Sound: ON" : "🔇 Sound: OFF";
  });
}

// the pet tells us which mood it is dreaming about -> highlight that pill
pet3D.onDream = (m) => {
  document.querySelectorAll(".pill").forEach((p) => p.classList.toggle("dreaming", !!m && p.dataset.mood === m));
};

// The mood pills only DISPLAY Jeff's current mood: they are not clickable.

// Day / Night button
const nightBtn = document.getElementById("night-toggle");
if (nightBtn) {
  nightBtn.addEventListener("click", () => {
    nightOverride = !isNightNow();
    refreshPet();
  });
}

document.querySelectorAll(".metric-card").forEach((card) => {
  card.addEventListener("click", () => {
    document.querySelectorAll(".metric-card").forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    selectedMetric = card.dataset.metric;
    renderChart();
  });
});

function calcStats(values) {
  const nums = values.filter((v) => !Number.isNaN(v));
  if (!nums.length) return { min: "--", avg: "--", max: "--" };
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  return {
    min: Number.isInteger(min) ? min : min.toFixed(2),
    avg: avg.toFixed(1),
    max: Number.isInteger(max) ? max : max.toFixed(2)
  };
}

function renderChart() {
  const meta = METRIC_META[selectedMetric];
  const titleEl = document.getElementById("chart-title");
  const subEl = document.getElementById("chart-sub");
  const tagEl = document.getElementById("threshold-tag");
  if (titleEl) titleEl.textContent = `${meta.label} — Last Hour`;
  if (subEl) subEl.textContent = `Dashed red line = Threshold (${meta.threshold}${meta.unit})`;
  if (tagEl) tagEl.textContent = `Threshold: ${meta.threshold}${meta.unit}`;

  const canvas = document.getElementById("metric-chart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  const W = Math.max(rect.width, 300);
  const H = 250;

  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pad = { top: 20, right: 20, bottom: 28, left: 46 };
  ctx.clearRect(0, 0, W, H);

  const points = lastHourRows
    .slice(-60)
    .map((r) => ({ time: r[0], val: parseFloat(r[meta.idx]) }))
    .filter((p) => !Number.isNaN(p.val));

  if (points.length < 2) {
    ctx.fillStyle = "#627d98";
    ctx.font = "14px sans-serif";
    ctx.fillText("Waiting for collector samples in data/history.csv...", pad.left, H / 2);
    return;
  }

  const vals = points.map((p) => p.val);
  const maxY = Math.max(meta.threshold * 1.25, ...vals, 1);
  const minY = 0;

  const toX = (i) => pad.left + (i / (points.length - 1)) * (W - pad.left - pad.right);
  const toY = (v) => H - pad.bottom - ((v - minY) / (maxY - minY)) * (H - pad.top - pad.bottom);

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#627d98";
  ctx.font = "11px sans-serif";
  for (let i = 0; i <= 4; i++) {
    const val = (maxY / 4) * i;
    const y = toY(val);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.stroke();
    ctx.fillText(Math.round(val), 8, y + 4);
  }

  const threshY = toY(meta.threshold);
  ctx.save();
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(pad.left, threshY);
  ctx.lineTo(W - pad.right, threshY);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = meta.color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = toX(i);
    const y = toY(p.val);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.fillStyle = "#627d98";
  ctx.fillText(points[0].time, pad.left, H - 8);
  ctx.fillText(points[points.length - 1].time, W - pad.right - 52, H - 8);
}

function applyRowData(rows) {
  lastHourRows = rows.slice(-720);
  const latest = lastHourRows[lastHourRows.length - 1];

  const timeStr = latest[0];
  const cpu = parseFloat(latest[2]);
  const mem = parseFloat(latest[3]);
  const diskFree = parseFloat(latest[4]);
  const load1 = parseFloat(latest[5]);
  const tempVal = parseFloat(latest[6]);
  const openFiles = parseFloat(latest[7]);

  const updateCard = (key, curDisplay, colIdx, suffix = "") => {
    const valEl = document.getElementById(`val-${key}`);
    const statEl = document.getElementById(`stat-${key}`);
    if (valEl) valEl.textContent = curDisplay;
    if (statEl) {
      const st = calcStats(lastHourRows.map((r) => parseFloat(r[colIdx])));
      statEl.textContent = `min ${st.min}${suffix} / avg ${st.avg}${suffix} / max ${st.max}${suffix}`;
    }
  };

  updateCard("cpu", Number.isNaN(cpu) ? "--%" : `${cpu}%`, 2, "%");
  updateCard("mem", Number.isNaN(mem) ? "--%" : `${mem}%`, 3, "%");
  updateCard("disk", Number.isNaN(diskFree) ? "--%" : `${diskFree}%`, 4, "%");
  updateCard("load", Number.isNaN(load1) ? "--" : `${load1}`, 5, "");
  updateCard("temp", Number.isNaN(tempVal) ? "--°C" : `${tempVal}°C`, 6, "°C");
  updateCard("files", Number.isNaN(openFiles) ? "--" : `${openFiles}`, 7, "");

  return { timeStr, cpu, mem, diskFree, load1, tempVal, openFiles };
}

async function pollSystem() {
  try {
    await loadThresholds();          // re-read every poll, so a changed threshold shows up within 5 s
    let res = await fetch(DATA_BASE + "history.csv?t=" + Date.now());
    if (!res.ok) res = await fetch(DATA_BASE + "cpu.csv?t=" + Date.now());   // collector default name
    if (!res.ok) throw new Error("history.csv / cpu.csv not found yet");

    const text = await res.text();
    const lines = text
      .trim()
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("time|"));

    if (!lines.length) throw new Error("No metric rows yet");

    const parsedRows = lines.map((l) => l.split("|").map((s) => s.trim()));
    const { cpu, mem, diskFree, load1, tempVal, openFiles } = applyRowData(parsedRows);
    const hasTemp = !Number.isNaN(tempVal);

    // Shared alerts file written by collect/alert.sh AND guard.sh:
    //   collector: time|epoch|mood|metric|value|reason
    //   guard:     time|epoch|SCARED|detail
    let alertLines = [];
    try {
      const aRes = await fetch(DATA_BASE + "alerts.log?t=" + Date.now());
      if (aRes.ok) alertLines = (await aRes.text()).replace(/\r/g, "").trim().split("\n").filter(Boolean);
    } catch (_) {}
    const alerts = alertLines.map(parseAlert);

    // Guard is "scared" if it raised a SCARED alert within the last 60 s of collector time
    const latestEpoch = parseInt(parsedRows[parsedRows.length - 1][1], 10) || Math.floor(Date.now() / 1000);
    const recentScared = alerts.filter((a) => a.mood.toUpperCase() === "SCARED" && latestEpoch - a.epoch <= SCARED_SECS).pop();
    let guard = recentScared
      ? { status: "SCARED", reason: recentScared.details }
      : { status: "SAFE", reason: "All checks clear." };

    const guardEl = document.getElementById("guard-status");
    if (guardEl) {
      guardEl.textContent = `${guard.status} — ${guard.reason}`;
      guardEl.parentElement.classList.toggle("scared", guard.status === "SCARED");
    }

    let brain = { mood: "Happy", reason: "All metrics stable." };
    try {
      const bRes = await fetch(DATA_BASE + "prediction.json?t=" + Date.now());
      if (bRes.ok) brain = await bRes.json();
    } catch (_) {}

    const predMoodEl = document.getElementById("pred-mood");
    const predReasonEl = document.getElementById("pred-reason");
    if (predMoodEl) {
      predMoodEl.textContent = `Prediction: ${brain.mood}`;
      predMoodEl.classList.toggle("worried", brain.mood === "Worried");
    }
    if (predReasonEl) predReasonEl.textContent = brain.reason;

    // Sleeping (DESIGN.md): cpu <= 1 (rounded reading) for 5 real minutes = 60 samples
    const winRows = lastHourRows.filter((r) => latestEpoch - (parseInt(r[1], 10) || 0) <= 300);
    const isSleeping = winRows.length >= 55 && winRows.every((r) => parseFloat(r[2]) <= 1);

    let nextMood = "Happy";
    let reason = "All metrics within healthy thresholds.";

    if (guard.status === "SCARED") {
      nextMood = "Scared";
      reason = guard.reason;
    } else if (hasTemp ? tempVal > TH.temp : (openFiles > TH.files || mem > TH.mem)) {
      nextMood = "Feverish";
      if (hasTemp) reason = `Temp (${tempVal}°C) > ${TH.temp}°C`;
      else reason = openFiles > TH.files ? `Open files (${openFiles}) > ${TH.files}` : `Memory (${mem}%) > ${TH.mem}%`;
    } else if (diskFree < TH.disk) {
      nextMood = "Hungry";
      reason = `Free disk (${diskFree}%) < ${TH.disk}%`;
    } else if (cpu > TH.cpu || load1 > TH.load) {
      nextMood = "Tired";
      reason = cpu > TH.cpu ? `CPU (${cpu}%) > ${TH.cpu}%` : `Load1 (${load1}) > ${TH.load}`;
    } else if (brain.mood === "Bored") {
      nextMood = "Bored";
      reason = brain.reason;
    } else if (brain.mood === "Worried") {
      nextMood = "Worried";
      reason = brain.reason;
    } else if (isSleeping) {
      nextMood = "Sleeping";
      reason = "CPU < 10% for 5 consecutive minutes (60N).";
    }

    // debounce: only switch after the same candidate was seen HOLD_POLLS times (Scared switches at once)
    if (nextMood === currentMood) {
      pendingMood = null; pendingCount = 0;
    } else {
      if (nextMood === pendingMood) pendingCount++; else { pendingMood = nextMood; pendingCount = 1; }
      if (nextMood === "Scared" || pendingCount >= HOLD_POLLS) {
        moodTransitions.unshift({ oldMood: currentMood, newMood: nextMood, reason });
        currentMood = nextMood;
        pendingMood = null; pendingCount = 0;
        renderMoodTable();
      }
    }

    if (typeof pet3D.setExtraMetricState === "function") {
      pet3D.setExtraMetricState(openFiles);
    }
    refreshPet();

    renderChart();

    const last7 = alerts.slice(-7).reverse();
    const countEl = document.getElementById("alert-count");
    if (countEl) countEl.textContent = `${alerts.length} total`;
    const tbody = document.getElementById("error-log-body");
    if (tbody && last7.length) {
      tbody.innerHTML = last7
        .map((a) => `<tr><td>${a.time}</td><td><strong>${a.mood}</strong></td><td><code>${a.metric}</code></td><td>${a.details}</td></tr>`)
        .join("");
    }
  } catch (_) {
    if (!lastHourRows.length) {
      applyRowData([["--:--:--", "0", "NaN", "NaN", "NaN", "NaN", "NaN", "NaN"]]);
      refreshPet();
      renderChart();
    }
  }
}

// Decides what the pet shows: real mood by day, Sleeping (+ dream) at night.
// A security scare (Scared) still wakes Jeff up at night.
function refreshPet() {
  const night = isNightNow();
  let shown = currentMood;
  if (night) shown = "Sleeping";            // at night Jeff ALWAYS sleeps (even a scare becomes a nightmare)

  pet3D.dreamAbout = currentMood;           // what he dreams about first
  pet3D.setNight(night);
  pet3D.setMood(shown);

  document.querySelectorAll(".pill").forEach((p) => p.classList.toggle("active", p.dataset.mood === shown));
  if (nightBtn) nightBtn.textContent = night ? "🌙 Night" : "☀️ Day";
}

function parseAlert(line) {
  const f = line.split("|").map((x) => x.trim());
  const epoch = parseInt(f[1], 10) || 0;
  if (f.length >= 6) return { time: f[0], epoch, mood: f[2], metric: f[3], details: f[5] };
  // guard format: detail looks like "file_changed:/path" or "new_port:8080"
  const detail = f.slice(3).join("|");
  return { time: f[0], epoch, mood: f[2] || "", metric: detail.split(":")[0], details: detail };
}

function renderMoodTable() {
  const tbody = document.getElementById("mood-history-body");
  if (!tbody || !moodTransitions.length) return;
  tbody.innerHTML = moodTransitions
    .slice(0, 15)
    .map(
      (tr) => `
      <tr>
        <td>${tr.oldMood}</td>
        <td><strong>${tr.newMood}</strong></td>
        <td>${tr.reason}</td>
      </tr>`
    )
    .join("");
}

setInterval(refreshPet, 1000);
setInterval(pollSystem, 5000);
pollSystem();
