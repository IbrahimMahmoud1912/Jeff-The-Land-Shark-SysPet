#!/usr/bin/env bash
# Stress diary helper: runs the 3 experiments and writes the times to evidence/stress-diary/
# Run collect.sh in another terminal first. Take a screenshot of the pet during each phase.
OUT="${1:-../evidence/stress-diary/$(whoami)-diary.txt}"
log(){ echo "$(date +%T) $*" | tee -a "$OUT"; }
echo "user=$(whoami) host=$(hostname)" | tee "$OUT"

log "CPU: start  -> yes > /dev/null &"
yes > /dev/null & pid=$!; sleep 120; kill $pid; log "CPU: stopped (kill $pid)"; sleep 30

log "DISK: start -> fallocate -l 1G big.tmp"
fallocate -l 1G big.tmp; sleep 60; rm -f big.tmp; log "DISK: big.tmp deleted"; sleep 30

log "MEMORY: open many tabs/programs by hand now, then press Enter"; read -r
log "MEMORY: done"
