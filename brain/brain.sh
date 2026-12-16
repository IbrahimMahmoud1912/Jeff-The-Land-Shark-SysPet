#!/usr/bin/env bash
set -u

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HISTORY_FILE="$PROJECT_DIR/data/history.csv"
PRED_FILE="$PROJECT_DIR/data/prediction.json"
REPORT_FILE="$PROJECT_DIR/report.html"

mkdir -p "$PROJECT_DIR/data"

while true; do
    if [ -f "$HISTORY_FILE" ]; then
        CLEAN_LINES=$(tr -d '\r' < "$HISTORY_FILE" | grep -v '^$' | grep -v '^time|')
        LINE_COUNT=$(printf "%s\n" "$CLEAN_LINES" | grep -c '.' || true)

        if [ "$LINE_COUNT" -ge 4 ]; then
            # Expected pipe format: time | ... | cpu(3) | mem(4) | disk_free(5) | load1(6) | temp(7) | open_files(8)
            PRED_JSON=$(printf "%s\n" "$CLEAN_LINES" | tail -n 20 | awk -F'|' '
            {
                gsub(/^[ \t]+|[ \t]+$/, "", $3)
                gsub(/^[ \t]+|[ \t]+$/, "", $4)
                gsub(/^[ \t]+|[ \t]+$/, "", $5)
                if ($3 ~ /^-?[0-9]+(\.[0-9]+)?$/) {
                    count++
                    cpu[count] = $3 + 0
                    sum_cpu += $3 + 0
                    if ($5 ~ /^-?[0-9]+(\.[0-9]+)?$/) {
                        disk[count] = $5 + 0
                        has_disk++
                        sum_disk += $5 + 0
                    }
                }
            }
            END {
                if (count == 0) {
                    print "{\"mood\":\"Happy\",\"reason\":\"Gathering initial ocean data...\"}"
                    exit
                }
                avg_cpu = sum_cpu / count
                avg_disk = (has_disk > 0) ? (sum_disk / has_disk) : 100

                half = int(count / 2)
                if (half < 1) half = 1
                first_cpu = 0; second_cpu = 0
                for (i = 1; i <= half; i++) first_cpu += cpu[i]
                for (i = half + 1; i <= count; i++) second_cpu += cpu[i]

                first_avg = first_cpu / half
                second_avg = (count - half > 0) ? (second_cpu / (count - half)) : first_avg
                slope = second_avg - first_avg
                projected_cpu = avg_cpu + (slope * 1.5)

                if (projected_cpu > 70) {
                    printf("{\"mood\":\"Worried\",\"reason\":\"CPU rising fast (avg %.1f%%, trend %+.1f%%). Projected %.1f%% in 30m.\"}", avg_cpu, slope, projected_cpu)
                } else if (has_disk > 0 && avg_disk < 18) {
                    printf("{\"mood\":\"Worried\",\"reason\":\"Free disk trending low (%.1f%% left). Jeff will get hungry soon!\"}", avg_disk)
                } else {
                    printf("{\"mood\":\"Happy\",\"reason\":\"Steady waters! Moving avg CPU %.1f%%, Disk free %.1f%%.\"}", avg_cpu, avg_disk)
                }
            }')

            printf "%s\n" "$PRED_JSON" > "$PRED_FILE.tmp" && mv "$PRED_FILE.tmp" "$PRED_FILE"

            printf "%s\n" "$CLEAN_LINES" | tail -n 720 | awk -F'|' '
            BEGIN {
                print "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><title>Jeff Hourly Report</title>"
                print "<style>body{font-family:sans-serif;background:#0b192c;color:#e0f2fe;padding:2rem;}"
                print "table{width:100%;border-collapse:collapse;margin-top:1rem;background:#1e3a5f;}"
                print "th,td{padding:10px;border:1px solid #38bdf8;text-align:center;}th{background:#0284c7;}</style></head><body>"
                print "<h1>🦈 Jeff the Land Shark — Last Hour Health Report</h1>"
                print "<table><tr><th>Time</th><th>CPU %</th><th>Mem %</th><th>Free Disk %</th><th>Load</th><th>Open Files</th></tr>"
            }
            {
                for (i = 1; i <= NF; i++) gsub(/^[ \t]+|[ \t]+$/, "", $i)
                rows++
                c = ($3 ~ /^-?[0-9]+(\.[0-9]+)?$/) ? ($3 + 0) : 0
                m = ($4 ~ /^-?[0-9]+(\.[0-9]+)?$/) ? ($4 + 0) : 0
                d = ($5 ~ /^-?[0-9]+(\.[0-9]+)?$/) ? ($5 + 0) : 0

                sum_cpu += c; sum_mem += m; sum_disk += d
                if (rows == 1 || c > max_cpu) max_cpu = c

                row_html[rows] = "<tr><td>" $1 "</td><td>" $3 "%</td><td>" $4 "%</td><td>" $5 "%</td><td>" $6 "</td><td>" $8 "</td></tr>"
            }
            END {
                start = (rows > 14) ? (rows - 14) : 1
                for (i = start; i <= rows; i++) print row_html[i]
                print "</table>"
                if (rows > 0) {
                    printf("<h3>Summary (%d samples): Avg CPU: %.1f%% | Peak CPU: %.1f%% | Avg Mem: %.1f%% | Avg Free Disk: %.1f%%</h3>", rows, sum_cpu/rows, max_cpu, sum_mem/rows, sum_disk/rows)
                }
                print "<p><a href=\"index.html\" style=\"color:#38bdf8;\">← Back to Live Jeff</a></p></body></html>"
            }' > "$REPORT_FILE.tmp" && mv "$REPORT_FILE.tmp" "$REPORT_FILE"
        fi
    fi
    sleep 15
done