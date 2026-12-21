#!/usr/bin/env bash
# SysPet - SENSES alert check. Input: one log line. Writes to alerts.log ONLY when the mood changes.
# Handles the moods owned by "senses": Feverish > Hungry > Tired (priority from DESIGN.md).
# alerts.log format: time|epoch|mood|metric|value|reason
set -u
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$DIR/config.env"
mkdir -p "$DATA_DIR"

IFS='|' read -r t epoch cpu mem disk load temp files <<< "$1"

mood="Happy"; metric=""; value=""; reason=""
# awk does the float comparison for load1
tired_load=$(awk -v l="$load" -v th="$TIRED_LOAD" 'BEGIN{print (l>th)?1:0}')

# 1) Feverish: لو temp موجودة (رقم مش NA) يبص عليها هي بس، غير كده يبص على open_files بعدين mem_pct
if [[ "$temp" =~ ^[0-9]+$ ]]; then
  if (( temp > FEVER_TEMP )); then
    mood="Feverish"; metric="temp_c"; value="$temp"; reason="temp_c $temp > $FEVER_TEMP"
  fi
else
  if   (( files > FEVER_FILES )); then mood="Feverish"; metric="open_files"; value="$files"; reason="open_files $files > $FEVER_FILES"
  elif (( mem   > FEVER_MEM   )); then mood="Feverish"; metric="mem_pct";    value="$mem";   reason="mem_pct $mem > $FEVER_MEM"
  fi
fi

# 2) Hungry و Tired (يشتغلوا لو Feverish متحققش)
if [[ "$mood" == "Happy" ]]; then
  if   (( disk < HUNGRY_DISK )); then mood="Hungry"; metric="disk_free_pct"; value="$disk"; reason="disk_free_pct $disk < $HUNGRY_DISK"
  elif (( cpu  > TIRED_CPU   )); then mood="Tired";  metric="cpu_pct";       value="$cpu";  reason="cpu_pct $cpu > $TIRED_CPU"
  elif (( tired_load ));         then mood="Tired";  metric="load1";         value="$load"; reason="load1 $load > $TIRED_LOAD"
  fi
fi


prev=$(cat "$STATE_FILE" 2>/dev/null || echo "Happy")
if [[ "$mood" != "$prev" ]]; then
  echo "$mood" > "$STATE_FILE"
  if [[ "$mood" != "Happy" ]]; then
    echo "$t|$epoch|$mood|$metric|$value|$reason" >> "$ALERT_FILE"
    echo "[ALERT] $t Jeff is $mood ($reason)"
  else
    echo "[OK] $t Jeff is Happy again (was $prev)"
  fi
fi
