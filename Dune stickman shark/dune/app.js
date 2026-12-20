const pet3D = new SharkPet("pet-3d-canvas");
let manualMood = null;
let manualUntil = 0;

const METRIC_META = {
  cpu:   { label: "CPU Usage (%)",     idx: 2, threshold: 20,   unit: "%",  color: "#0284c7" },
  mem:   { label: "Memory Usage (%)",  idx: 3, threshold: 75,   unit: "%",  color: "#7c3aed" },
  disk:  { label: "Free Disk (%)",     idx: 4, threshold: 15,   unit: "%",  color: "#ea580c" },
  load:  { label: "Load Average (1m)", idx: 5, threshold: 1.5,  unit: "",   color: "#0d9488" },
  temp:  { label: "Temperature (°C)",  idx: 6, threshold: 75,   unit: "°C", color: "#dc2626" },
  files: { label: "Open Files",        idx: 7, threshold: 1200, unit: "",   color: "#2563eb" }
};

let selectedMetric = "cpu";
let lastHourRows = [];
let currentMood = "Happy";
const moodTransitions = [];

const soundBtn = document.getElementById("sound-toggle");
if (soundBtn) {
  soundBtn.addEventListener("click", (e) => {
    pet3D.soundEnabled = !pet3D.soundEnabled;
    e.target.textContent = pet3D.soundEnabled ? "🔊 Sound: ON" : "🔇 Sound: OFF";
  });
}

// Click a mood pill to preview that mood for 20 seconds.
document.querySelectorAll(".pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    manualMood = pill.dataset.mood;
    manualUntil = Date.now() + 20000;
    pet3D.setMood(manualMood);
    document.querySelectorAll(".pill").forEach((p) => p.classList.toggle("active", p === pill));
  });
});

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
    ctx.fillText("Waiting for collector samples in ./data/history.csv...", pad.left, H / 2);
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
    const res = await fetch("./data/history.csv?t=" + Date.now());
    if (!res.ok) throw new Error("history.csv not found yet");

    const text = await res.text();
    const lines = text
      .trim()
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("time|"));

    if (!lines.length) throw new Error("No metric rows yet");

    const parsedRows = lines.map((l) => l.split("|").map((s) => s.trim()));
    const { cpu, mem, diskFree, load1, openFiles } = applyRowData(parsedRows);

    let guard = { status: "SAFE", reason: "No security threats detected." };
    try {
      const gRes = await fetch("./data/security.json?t=" + Date.now());
      if (gRes.ok) guard = await gRes.json();
    } catch (_) {}

    const guardEl = document.getElementById("guard-status");
    if (guardEl) {
      guardEl.textContent = `${guard.status} — ${guard.reason}`;
      guardEl.parentElement.classList.toggle("scared", guard.status === "SCARED");
    }

    let brain = { mood: "Happy", reason: "All metrics stable." };
    try {
      const bRes = await fetch("./data/prediction.json?t=" + Date.now());
      if (bRes.ok) brain = await bRes.json();
    } catch (_) {}

    const predMoodEl = document.getElementById("pred-mood");
    const predReasonEl = document.getElementById("pred-reason");
    if (predMoodEl) {
      predMoodEl.textContent = `Prediction: ${brain.mood}`;
      predMoodEl.classList.toggle("worried", brain.mood === "Worried");
    }
    if (predReasonEl) predReasonEl.textContent = brain.reason;

    const last60 = lastHourRows.slice(-60);
    const isSleeping = last60.length >= 60 && last60.every((r) => parseFloat(r[2]) < 10);

    let nextMood = "Happy";
    let reason = "All metrics within healthy thresholds.";

    if (guard.status === "SCARED") {
      nextMood = "Scared";
      reason = guard.reason;
    } else if (openFiles > 1200 || mem > 75) {
      nextMood = "Feverish";
      reason = openFiles > 1200 ? `Open files (${openFiles}) > 1200` : `Memory (${mem}%) > 75%`;
    } else if (diskFree < 15) {
      nextMood = "Hungry";
      reason = `Free disk (${diskFree}%) < 15%`;
    } else if (cpu > 20 || load1 > 1.5) {
      nextMood = "Tired";
      reason = cpu > 20 ? `CPU (${cpu}%) > 20%` : `Load1 (${load1}) > 1.5`;
    } else if (brain.mood === "Worried") {
      nextMood = "Worried";
      reason = brain.reason;
    } else if (isSleeping) {
      nextMood = "Sleeping";
      reason = "CPU < 10% for 5 consecutive minutes (60N).";
    }

    if (nextMood !== currentMood) {
      moodTransitions.unshift({
        oldMood: currentMood,
        newMood: nextMood,
        reason
      });
      currentMood = nextMood;
      renderMoodTable();
    }

    const manualActive = manualMood && Date.now() < manualUntil;
    pet3D.setMood(manualActive ? manualMood : currentMood);
    if (typeof pet3D.setExtraMetricState === "function") {
      pet3D.setExtraMetricState(openFiles);
    }

    document.querySelectorAll(".pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.mood === (manualActive ? manualMood : currentMood));
    });

    renderChart();

    try {
      const eRes = await fetch("./data/error_log?t=" + Date.now());
      if (eRes.ok) {
        const errLines = (await eRes.text()).trim().split("\n").filter(Boolean);
        const last7 = errLines.slice(-7).reverse();
        const countEl = document.getElementById("alert-count");
        if (countEl) countEl.textContent = `${errLines.length} total`;
        const tbody = document.getElementById("error-log-body");
        if (tbody && last7.length) {
          tbody.innerHTML = last7
            .map((line) => {
              const [t, m, met, det] = line.split("|");
              return `<tr><td>${t || ""}</td><td><strong>${m || ""}</strong></td><td><code>${met || ""}</code></td><td>${det || ""}</td></tr>`;
            })
            .join("");
        }
      }
    } catch (_) {}
  } catch (_) {
    if (!lastHourRows.length) {
      applyRowData([["--:--:--", "0", "NaN", "NaN", "NaN", "NaN", "NaN", "NaN"]]);
      document.querySelectorAll(".pill").forEach((p) => {
        p.classList.toggle("active", p.dataset.mood === currentMood);
      });
      renderChart();
    }
  }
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

setInterval(pollSystem, 5000);
pollSystem();