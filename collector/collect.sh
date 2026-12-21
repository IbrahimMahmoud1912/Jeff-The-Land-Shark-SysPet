#!/usr/bin/env bash
# SysPet - SENSES: samples the machine every N seconds and appends one line to the log.
# Format: time|epoch|cpu_pct|mem_pct|disk_free_pct|load1|temp_c|open_files
set -u
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=config.env
source "$DIR/config.env"
mkdir -p "$DATA_DIR"

# ---- CPU %: compare /proc/stat twice, 1 second apart -------------------------
cpu_sample() {
  # first line of /proc/stat: cpu user nice system idle iowait irq softirq steal ...
  local user nice system idle iowait irq softirq steal
  read -r _ user nice system idle iowait irq softirq steal _ < /proc/stat
  echo "$((user+nice+system+idle+iowait+irq+softirq+steal)) $((idle+iowait))"
}
get_cpu() {
  local t1 i1 t2 i2 dt di
  read -r t1 i1 <<< "$(cpu_sample)"
  sleep 1
  read -r t2 i2 <<< "$(cpu_sample)"
  dt=$((t2-t1)); di=$((i2-i1))
  if (( dt > 0 )); then echo $(( (100*(dt-di) + dt/2) / dt )); else echo 0; fi
}

# ---- Memory % used: (MemTotal - MemAvailable) / MemTotal ---------------------
get_mem() {
  awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{ if(t>0) printf "%d", (t-a)*100/t+0.5; else print 0 }' /proc/meminfo
}

# ---- Disk free %: 100 - used% of DISK_PATH -----------------------------------
get_disk_free() {
  local v
  v=$(df -P "$DISK_PATH" 2>/dev/null | awk 'NR==2{gsub("%","",$5); print 100-$5}')
  if [[ -z "$v" ]]; then            # path missing: never log an empty value
    v=$(df -P / 2>/dev/null | awk 'NR==2{gsub("%","",$5); print 100-$5}')
  fi
  echo "${v:-100}"
}

# ---- Load average (1 minute) --------------------------------------------------
get_load1() { cut -d' ' -f1 /proc/loadavg; }

# ---- Temperature in C, or NA (normal in WSL / VM / containers) ---------------
get_temp() {
  local f best=""
  for f in /sys/class/thermal/thermal_zone*/temp; do  #mn el kernal  
    [[ -r "$f" ]] || continue
    local v; v=$(cat "$f" 2>/dev/null) || continue
    [[ "$v" =~ ^[0-9]+$ ]] && { best=$(( v/1000 )); break; }
  done
  if [[ -z "$best" ]] && command -v sensors >/dev/null 2>&1; then # lw mal2a4 haga fe el kernal 
        best=$(sensors 2>/dev/null | awk '/^(Package id 0|Tctl|CPU|temp1):/ {
      if (match($0, /\+[0-9]+(\.[0-9]+)?/)) { print int(substr($0, RSTART+1, RLENGTH-1)); exit } }')
  fi
  if [[ -z "$best" ]] && [[ -f "$DIR/get_temp.sh" ]]; then
    best=$(bash "$DIR/get_temp.sh" 2>/dev/null)
    [[ "$best" =~ ^[0-9]+$ ]] || best=""
  fi

  echo "${best:-NA}"
}

# ---- Extra metric: open files = allocated file handles (kernel-wide) ----------
# In WSL/VM this is the kernel of that VM, which is exactly what our extra metric means.
get_open_files() { awk '{print $1}' /proc/sys/fs/file-nr; }

echo "[senses] collecting every ${INTERVAL}s -> $LOG_FILE (Ctrl+C to stop)"
while true; do
  start=$(date +%s)
  cpu=$(get_cpu)                 # takes ~1s
  mem=$(get_mem)
  disk=$(get_disk_free)
  load=$(get_load1)
  temp=$(get_temp)
  files=$(get_open_files)

  line=$(printf '%s|%s|%s|%s|%s|%s|%s|%s' \
    "$(date +%T)" "$(date +%s)" "$cpu" "$mem" "$disk" "$load" "$temp" "$files")
  echo "$line" >> "$LOG_FILE"
  echo "$line"

  bash "$DIR/alert.sh" "$line"        # mood check for Tired / Hungry / Feverish

  elapsed=$(( $(date +%s) - start ))
  (( elapsed < INTERVAL )) && sleep $(( INTERVAL - elapsed ))
done
