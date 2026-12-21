#!/usr/bin/env bash
# SysPet - run_all.sh : starts collector, brain, guard dog and the web server, then opens the web page.
# Press Ctrl+C to stop everything.
#
# CHANGE THRESHOLDS (the collector, the brain and the web page all use the same values):
#   1) type a number in the block below            (leave "" to keep the value in collector/config.env)
#   2) or on the command line:   ./run_all.sh HUNGRY_DISK=100 TIRED_CPU=30
#   3) or as variables:          HUNGRY_DISK=100 ./run_all.sh
# Order of priority: command line > variables > this block > collector/config.env
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT" || exit 1

# ---------------- THRESHOLDS: edit here ----------------
TIRED_CPU_NEW=""       # Tired    when cpu_pct  >  this   (config.env default 20)
TIRED_LOAD_NEW=""      # Tired    when load1    >  this   (default 1.5)
HUNGRY_DISK_NEW=""     # Hungry   when disk free % < this (default 15)
FEVER_MEM_NEW=""       # Feverish when mem_pct  >  this   (default 75)
FEVER_FILES_NEW=""     # Feverish when open_files > this  (default 1200)
FEVER_TEMP_NEW=""      # Feverish when temp_c   >  this   (default 75, web page + brain only)
# --------------------------------------------------------

for a in "$@"; do
  [[ "$a" =~ ^[A-Z_]+=.+$ ]] && export "$a"
done
for v in TIRED_CPU TIRED_LOAD HUNGRY_DISK FEVER_MEM FEVER_FILES FEVER_TEMP; do
  n="${v}_NEW"
  [[ -z "${!v:-}" && -n "${!n}" ]] && export "$v=${!n}"
done

PORT="${PORT:-8000}"
WEBDIR="$(ls -d Web web 2>/dev/null | head -1)"
URL="http://localhost:$PORT/${WEBDIR:-Web}/index.html"
mkdir -p data/run_logs

sed -i 's/\r$//' collector/*.sh collector/*.env brain/*.sh guard/*.sh 2>/dev/null

# final threshold values (config.env + your changes) -> data/thresholds.json, read by the web page
( source collector/config.env
  printf '{"cpu":%s,"mem":%s,"disk":%s,"load":%s,"temp":%s,"files":%s}\n' \
    "$TIRED_CPU" "$FEVER_MEM" "$HUNGRY_DISK" "$TIRED_LOAD" "${FEVER_TEMP:-75}" "$FEVER_FILES" > data/thresholds.json )

trap 'kill $(jobs -p) 2>/dev/null; exit 0' INT TERM EXIT

bash collector/collect.sh >> data/run_logs/collector.log 2>&1 &
bash brain/brain.sh       >> data/run_logs/brain.log     2>&1 &
bash guard/guard.sh       >> data/run_logs/guard.log     2>&1 &
python3 -m http.server "$PORT" --bind 127.0.0.1 >> data/run_logs/web.log 2>&1 &

# open the page in the default browser (WSL -> Windows browser, Linux, macOS, Git Bash)
sleep 2
if   command -v wslview   >/dev/null 2>&1; then wslview "$URL"
elif command -v cmd.exe   >/dev/null 2>&1; then cmd.exe /c start "" "$URL"
elif command -v explorer.exe >/dev/null 2>&1; then explorer.exe "$URL"
elif command -v xdg-open  >/dev/null 2>&1; then xdg-open "$URL"
elif command -v open      >/dev/null 2>&1; then open "$URL"
elif command -v start     >/dev/null 2>&1; then start "" "$URL"
fi >/dev/null 2>&1

wait
