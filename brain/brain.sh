#!/usr/bin/env bash
set -u

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HISTORY_FILE="$PROJECT_DIR/data/history.csv"
PRED_FILE="$PROJECT_DIR/data/prediction.json"
REPORT_FILE="$PROJECT_DIR/report.html"

mkdir -p "$PROJECT_DIR/data"

# thresholds come from the senses config (collector/config.env), so brain, web and collector always agree
source "$PROJECT_DIR/collector/config.env"

while true; do
    if [ -f "$HISTORY_FILE" ]; then
        CLEAN_LINES=$(tr -d '\r' < "$HISTORY_FILE" | grep -v '^$' | grep -v '^time|')
        LINE_COUNT=$(printf "%s\n" "$CLEAN_LINES" | grep -c '.' || true)

        if [ "$LINE_COUNT" -ge 4 ]; then
            # Expected pipe format: time | epoch(2) | cpu(3) | mem(4) | disk_free(5) | load1(6) | temp(7) | open_files(8)
            # Prediction (uses real timestamps, not sample counts):
            #  1) metric already over its threshold -> prediction = that mood (Tired / Hungry / Feverish), says if still rising
            #  2) not over yet but a trend line (checked on the last 2 min AND the last 10 min) crosses it within 30 min -> Worried
            PRED_JSON=$(printf "%s\n" "$CLEAN_LINES" | tail -n 150 | awk -F'|' -v ths="$TIRED_CPU,$FEVER_MEM,$HUNGRY_DISK,$TIRED_LOAD,$FEVER_TEMP,$FEVER_FILES,$BOARD_CPU" '
            function trim(x){ gsub(/^[ \t]+|[ \t]+$/, "", x); return x }
            function isnum(x){ return x ~ /^-?[0-9]+(\.[0-9]+)?$/ }
            function json_esc(x){ gsub(/\\/, "\\\\", x); gsub(/"/, "\\\"", x); return x }
            {
                e[NR] = trim($2) + 0
                v[NR,1] = trim($3)
                v[NR,2] = trim($4)
                v[NR,3] = trim($5)
                v[NR,4] = trim($6)
                v[NR,5] = trim($7)
                v[NR,6] = trim($8)
                n = NR
            }
            function fit(k, win,   i, m, sx, sy, sxx, sxy, syy, x, y, den, vary) {
                m = sx = sy = sxx = sxy = syy = 0
                for (i = 1; i <= n; i++) {
                    if (last - e[i] > win || !isnum(v[i,k])) continue
                    if (k == 5 && (v[i,k] + 0) <= 0) continue
                    x = e[i] - last
                    y = v[i,k] + 0
                    m++; sx += x; sy += y; sxx += x*x; sxy += x*y; syy += y*y
                }
                if (m < 6) return 0
                den = m*sxx - sx*sx; if (den <= 0) return 0
                F_slope = (m*sxy - sx*sy) / den
                F_now = (sy - F_slope*sx) / m
                vary = m*syy - sy*sy
                F_r2 = (vary > 0) ? ((m*sxy - sx*sy)^2) / (den*vary) : 0
                return 1
            }
            END {
                if (n < 6) { print "{\"mood\":\"Happy\",\"reason\":\"Gathering initial ocean data...\"}"; exit }
                last = e[n]
                split("CPU,Memory,Free disk,Load,Temp,Open files", name, ",")
                split(ths, th, ",")
                split("1,1,-1,1,1,1", dir, ",")
                split("Tired,Feverish,Hungry,Tired,Feverish,Feverish", mood, ",")
                split("2,3,2,1,4,3", pri, ",")                 # Temp Feverish(4) > Feverish(3) > Hungry(2) > Tired(1)
                cur = ""; curPri = 0; best = ""; bestEta = 1e9
                for (k = 1; k <= 6; k++) {
                    if (!isnum(v[n,k])) continue
                    val = v[n,k] + 0
                    if (k == 5 && val <= 0) continue           # ignore missing/unreported sensor temps
                    over = (dir[k] > 0) ? (val > th[k]) : (val < th[k])
                    if (over) {
                        trend = ""
                        if (fit(k, 120) && F_slope * dir[k] > 0 && F_r2 >= 0.3) trend = " and still getting worse"
                        if (pri[k] > curPri) {
                            curPri = pri[k]
                            cur = mood[k]
                            unit = (k == 5) ? "C" : ""
                            curTxt = sprintf("%s is %s%s (threshold %s%s)%s.", name[k], val, unit, th[k], unit, trend)
                        }
                        continue
                    }
                    # not over yet: try a short (2 min) and a long (10 min) trend line
                    for (w = 1; w <= 2; w++) {
                        win = (w == 1) ? 120 : 600
                        if (!fit(k, win)) continue
                        if (F_r2 < 0.5 || F_slope * dir[k] <= 0) continue
                        base = (F_now > 0 || dir[k] < 0) ? F_now : val
                        eta = (th[k] - base) / F_slope
                        if (eta > 0 && eta <= 1800 && eta < bestEta) {
                            bestEta = eta
                            etaTxt = (eta < 60) ? "less than a minute" : sprintf("about %d min", int(eta/60 + 0.5))
                            unit = (k == 5) ? "C" : ""
                            if (dir[k] < 0)
                                best = sprintf("%s falling toward %s%s (now %s%s): crosses in %s.", name[k], th[k], unit, val, unit, etaTxt)
                            else
                                best = sprintf("%s rising toward %s%s (now %s%s): crosses in %s.", name[k], th[k], unit, val, unit, etaTxt)
                        }
                    }
                }
                if (cur != "") printf("{\"mood\":\"%s\",\"reason\":\"%s\"}", json_esc(cur), json_esc(curTxt))
                else if (best != "") printf("{\"mood\":\"Worried\",\"reason\":\"%s\"}", json_esc(best))
                else print "{\"mood\":\"Happy\",\"reason\":\"Steady waters. No threshold predicted within 30 min.\"}"
            }')

            printf "%s\n" "$PRED_JSON" > "$PRED_FILE.tmp" && mv "$PRED_FILE.tmp" "$PRED_FILE"

            printf "%s\n" "$CLEAN_LINES" | tail -n 720 | awk -F'|' '
            BEGIN {
                print "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><title>Jeff Hourly Report</title>"
                print "<style>body{font-family:sans-serif;background:#0b192c;color:#e0f2fe;padding:2rem;}"
                print "table{width:100%;border-collapse:collapse;margin-top:1rem;background:#1e3a5f;}"
                print "th,td{padding:10px;border:1px solid #38bdf8;text-align:center;}th{background:#0284c7;}</style></head><body>"
                print "<h1>🦈 Jeff the Land Shark — Last Hour Health Report</h1>"
                print "<table><tr><th>Time</th><th>CPU %</th><th>Mem %</th><th>Free Disk %</th><th>Load</th><th>Temp (°C)</th><th>Open Files</th></tr>"
            }
            {
                for (i = 1; i <= NF; i++) gsub(/^[ \t]+|[ \t]+$/, "", $i)
                rows++
                c = ($3 ~ /^-?[0-9]+(\.[0-9]+)?$/) ? ($3 + 0) : 0
                m = ($4 ~ /^-?[0-9]+(\.[0-9]+)?$/) ? ($4 + 0) : 0
                d = ($5 ~ /^-?[0-9]+(\.[0-9]+)?$/) ? ($5 + 0) : 0
                t = ($7 ~ /^-?[0-9]+(\.[0-9]+)?$/) ? ($7 + 0) : 0

                sum_cpu += c; sum_mem += m; sum_disk += d
                if (t > 0) { sum_temp += t; temp_rows++ }
                if (rows == 1 || c > max_cpu) max_cpu = c

                t_disp = (t > 0) ? (t "°C") : "N/A"
                row_html[rows] = "<tr><td>" $1 "</td><td>" $3 "%</td><td>" $4 "%</td><td>" $5 "%</td><td>" $6 "</td><td>" t_disp "</td><td>" $8 "</td></tr>"
            }
            END {
                start = (rows > 14) ? (rows - 14) : 1
                for (i = start; i <= rows; i++) print row_html[i]
                print "</table>"
                if (rows > 0) {
                    temp_avg = (temp_rows > 0) ? sprintf("%.1f°C", sum_temp/temp_rows) : "N/A"
                    printf("<h3>Summary (%d samples): Avg CPU: %.1f%% | Peak CPU: %.1f%% | Avg Mem: %.1f%% | Avg Free Disk: %.1f%% | Avg Temp: %s</h3>", rows, sum_cpu/rows, max_cpu, sum_mem/rows, sum_disk/rows, temp_avg)
                }
                print "<p><a href=\"index.html\" style=\"color:#38bdf8;\">← Back to Live Jeff</a></p></body></html>"
            }' > "$REPORT_FILE.tmp" && mv "$REPORT_FILE.tmp" "$REPORT_FILE"
        fi
    fi
    sleep 15
done