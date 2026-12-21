#!/usr/bin/env bash
# Reads CPU temperature (integer C) from Libre Hardware Monitor on Windows.
set -u

gw=$(ip route show default 2>/dev/null | awk '{print $3; exit}')
raw=""

for url in "http://localhost:8085/data.json" ${gw:+"http://$gw:8085/data.json"}; do
  raw=$(curl -s --max-time 2 "$url" 2>/dev/null)
  [[ -n "$raw" ]] && break
done

[[ -z "$raw" ]] && exit 0

printf '%s' "$raw" | tr '{}' '\n' \
  | grep -E '"SensorId":"/(intel|amd)cpu/[0-9]+/temperature/' \
  | awk '
      BEGIN { pkg=""; max=""; first="" }
      /"Text":"CPU Package"/ { pkg=$0 }
      /"Text":"Core Max"/    { max=$0 }
      NR==1                  { first=$0 }
      END {
        line = (pkg != "" ? pkg : (max != "" ? max : first))
        if (match(line, /"Value":"[0-9]+([.,][0-9]+)?/)) {
          val = substr(line, RSTART+9, RLENGTH-9)
          sub(",", ".", val)
          print int(val + 0.5)
        }
      }'
