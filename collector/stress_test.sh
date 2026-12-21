#!/usr/bin/env bash
# SysPet - stress test helper (senses)
#
# Purpose:
#   Runs the three stress experiments (CPU, disk, memory) and records the start/stop time of
#   each one in the stress diary, so the timestamps can be matched against the history log.
#
# Prerequisite:
#   collect.sh must already be running in another terminal.
#
# Usage:
#   ./stress_test.sh [diary_file]
#
# Options (environment variables):
#   CPU_SECS      duration of the CPU test, in seconds            (default: 120)
#   CPU_WORKERS   number of 'yes' processes                       (default: half of the cores)
#   DISK_GB       size of the temporary file, in GB               (default: 1)
#   DISK_DIR      directory of the temporary file; it must be on the same disk as DISK_PATH
#                                                                 (default: $HOME)
#   DISK_SECS     how long the file is kept, in seconds           (default: 60)
#   MEM_PCT       share of the RAM to allocate, in percent        (default: 45)
#   MEM_SECS      how long the memory is held, in seconds         (default: 60)
#   COOL          pause between the tests, in seconds             (default: 30)
#
# Output:
#   <repo>/evidence/stress-diary/<user>-<host>-diary.txt
#   <repo>/evidence/stress-diary/<user>-<host>-history.csv   (history lines recorded during the test)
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

# The diary name contains user and host, so diaries from different machines never collide.
ME="$(whoami)-$(hostname)"
OUT="${1:-$EVIDENCE_DIR/stress-diary/$ME-diary.txt}"
mkdir -p "$(dirname "$OUT")"
START_EPOCH=$(date +%s)
BIG="$DISK_DIR/syspet_big.tmp"
MEMFILE="/dev/shm/syspet_mem.tmp"

# Writes a timestamped line to the screen and to the diary.
log(){ echo "$(date +%T) $*" | tee -a "$OUT"; }

# Removes everything the test created, also when it is interrupted with Ctrl+C.
cleanup(){ pkill -P $$ yes 2>/dev/null; rm -f "$BIG" "$MEMFILE"; }
trap cleanup EXIT INT TERM

echo "user=$(whoami) host=$(hostname)" | tee "$OUT"
if [[ ! -s "$LOG_FILE" ]]; then
  echo "WARNING: $LOG_FILE is empty or missing. Start collect.sh first." | tee -a "$OUT"
fi

# ---------------- 1) CPU ----------------
# One 'yes' process keeps one core busy, so half of the cores are loaded by default.
log "CPU: started ($CPU_WORKERS workers on $(nproc) cores, ${CPU_SECS}s)"
for _ in $(seq "$CPU_WORKERS"); do yes > /dev/null & done
sleep "$CPU_SECS"
pkill -P $$ yes
log "CPU: stopped"
sleep "$COOL"

# ---------------- 2) DISK ----------------
# The file must be on the measured disk, otherwise disk_free_pct does not change.
if [[ "$(df -P "$DISK_DIR" | awk 'NR==2{print $1}')" != "$(df -P "$DISK_PATH" | awk 'NR==2{print $1}')" ]]; then
  log "WARNING: $DISK_DIR is not on the measured disk ($DISK_PATH)"
fi
avail_gb=$(df -P "$DISK_DIR" | awk 'NR==2{print int($4/1024/1024)}')
if (( avail_gb < DISK_GB + 5 )); then
  log "DISK: skipped (only ${avail_gb}G free in $DISK_DIR, ${DISK_GB}G + 5G spare required)"
else
  log "DISK: started (${DISK_GB}G file at $BIG, free before: $(df -P "$DISK_DIR" | awk 'NR==2{print 100-$5+0}')%)"
  fallocate -l "${DISK_GB}G" "$BIG"
  log "DISK: file created (free now: $(df -P "$DISK_DIR" | awk 'NR==2{print 100-$5+0}')%)"
  sleep "$DISK_SECS"
  rm -f "$BIG"
  log "DISK: file removed"
fi
sleep "$COOL"

# ---------------- 3) MEMORY ----------------
# /dev/shm is backed by RAM, so a file created there occupies real memory.
# Its size is limited to about 50% of the RAM by default, so the request is capped accordingly.
total_kb=$(awk '/^MemTotal:/{print $2}' /proc/meminfo)
want_mb=$(( total_kb * MEM_PCT / 100 / 1024 ))
shm_free_mb=$(df -Pm /dev/shm | awk 'NR==2{print $4}')
(( want_mb > shm_free_mb - 64 )) && want_mb=$(( shm_free_mb - 64 ))
log "MEMORY: started (${want_mb} MB via /dev/shm, ${MEM_SECS}s)"
fallocate -l "${want_mb}M" "$MEMFILE"
log "MEMORY: allocated"
sleep "$MEM_SECS"
rm -f "$MEMFILE"
log "MEMORY: released"

# ---------------- Evidence ----------------
# Keeps only the history lines recorded during this test (from 10 s before the start).
HIST_OUT="$(dirname "$OUT")/$ME-history.csv"
awk -F'|' -v s="$((START_EPOCH-10))" '$2>=s' "$LOG_FILE" > "$HIST_OUT" 2>/dev/null
log "HISTORY: $(wc -l < "$HIST_OUT") lines saved to $HIST_OUT"
log "DONE: stress test complete"