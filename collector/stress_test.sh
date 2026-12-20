#!/usr/bin/env bash
# SysPet - stress diary helper. Runs the 3 experiments and logs the times.
# Run ./collect.sh in another terminal FIRST. Take a screenshot of the pet during each phase.
#
# Usage:  ./stress_test.sh [diary_file]
# Optional overrides (example: CPU_SECS=60 DISK_GB=10 ./stress_test.sh):
#   CPU_SECS=120   how long the CPU test runs      CPU_WORKERS   number of "yes" (default: half of the cores)
#   DISK_GB=1      size of the big file            DISK_SECS=60  how long it stays
#   DISK_DIR=~     where the file is created (must be on the SAME disk as DISK_PATH)
#   MEM_PCT=45     % of the RAM to fill            MEM_SECS=60   how long it stays
#   COOL=30        cool-down between tests
# Output: <repo>/evidence/stress-diary/<user>-<host>-diary.txt  (+ -history.csv)
set -u
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$DIR/config.env"
CPU_SECS="${CPU_SECS:-120}"
CPU_WORKERS="${CPU_WORKERS:-$(( ($(nproc) + 1) / 2 ))}"
DISK_GB="${DISK_GB:-1}"
DISK_DIR="${DISK_DIR:-$HOME}"
DISK_SECS="${DISK_SECS:-60}"
MEM_PCT="${MEM_PCT:-45}"
MEM_SECS="${MEM_SECS:-60}"
COOL="${COOL:-30}"

ME="$(whoami)-$(hostname)"
OUT="${1:-$EVIDENCE_DIR/stress-diary/$ME-diary.txt}"
mkdir -p "$(dirname "$OUT")"
START_EPOCH=$(date +%s)
BIG="$DISK_DIR/syspet_big.tmp"
MEMFILE="/dev/shm/syspet_mem.tmp"
log(){ echo "$(date +%T) $*" | tee -a "$OUT"; }

# Clean up if you press Ctrl+C in the middle of a test
cleanup(){ pkill -P $$ yes 2>/dev/null; rm -f "$BIG" "$MEMFILE"; }
trap cleanup EXIT INT TERM

echo "user=$(whoami) host=$(hostname)" | tee "$OUT"
if [[ ! -s "$LOG_FILE" ]]; then
  echo "WARNING: $LOG_FILE is empty or missing. Start ./collect.sh in another terminal first!" | tee -a "$OUT"
fi

# ---------------- 1) CPU ----------------
log "CPU: start -> $CPU_WORKERS x 'yes > /dev/null &' (of $(nproc) cores) for ${CPU_SECS}s"
for _ in $(seq "$CPU_WORKERS"); do yes > /dev/null & done
sleep "$CPU_SECS"
pkill -P $$ yes
log "CPU: stopped"
sleep "$COOL"

# ---------------- 2) DISK ----------------
if [[ "$(df -P "$DISK_DIR" | awk 'NR==2{print $1}')" != "$(df -P "$DISK_PATH" | awk 'NR==2{print $1}')" ]]; then
  log "WARNING: DISK_DIR ($DISK_DIR) is on a different disk than DISK_PATH ($DISK_PATH): the pet will not feel this test."
fi
avail_gb=$(df -P "$DISK_DIR" | awk 'NR==2{print int($4/1024/1024)}')
if (( avail_gb < DISK_GB + 5 )); then
  log "DISK: skipped, only ${avail_gb}G free in $DISK_DIR (need ${DISK_GB}G + 5G spare). Lower DISK_GB."
else
  log "DISK: start -> fallocate -l ${DISK_GB}G $BIG  (free before: $(df -P "$DISK_DIR" | awk 'NR==2{print 100-$5+0}')%)"
  fallocate -l "${DISK_GB}G" "$BIG"
  log "DISK: file created (free now: $(df -P "$DISK_DIR" | awk 'NR==2{print 100-$5+0}')%)"
  sleep "$DISK_SECS"
  rm -f "$BIG"
  log "DISK: file deleted"
fi
sleep "$COOL"

# ---------------- 3) MEMORY (inside Linux: WSL/VM RAM, not Windows apps) ----------------
# /dev/shm is RAM-backed, so a file there really takes RAM. It is limited to ~50% of the RAM by default.
total_kb=$(awk '/^MemTotal:/{print $2}' /proc/meminfo)
want_mb=$(( total_kb * MEM_PCT / 100 / 1024 ))
shm_free_mb=$(df -Pm /dev/shm | awk 'NR==2{print $4}')
(( want_mb > shm_free_mb - 64 )) && want_mb=$(( shm_free_mb - 64 ))
log "MEMORY: start -> fill ${want_mb}MB of RAM via $MEMFILE for ${MEM_SECS}s"
fallocate -l "${want_mb}M" "$MEMFILE"
log "MEMORY: filled (mem_pct should be higher now; if it stays under FEVER_MEM=${FEVER_MEM}, run collect.sh with a lower FEVER_MEM for this test)"
sleep "$MEM_SECS"
rm -f "$MEMFILE"
log "MEMORY: released"

# Save only the history lines recorded during this test, next to the diary (evidence pack)
HIST_OUT="$(dirname "$OUT")/$ME-history.csv"
awk -F'|' -v s="$((START_EPOCH-10))" '$2>=s' "$LOG_FILE" > "$HIST_OUT" 2>/dev/null
log "HISTORY: $(wc -l < "$HIST_OUT") lines saved to $HIST_OUT"
log "ALL TESTS DONE: wait ${COOL}s, then Ctrl+C the collector"