#!/usr/bin/env bash
HISTORY_FILE="data/history.csv"
PRED_FILE="data/prediction.json"
REPORT_FILE="web/report.html"

while true; do
    if [ -f "$HISTORY_FILE" ] && [ "$(wc -l < "$HISTORY_FILE")" -gt 3 ]; then
        # Analyze last 20 samples using awk
        PRED_JSON=$(tail -n 20 "$HISTORY_FILE" | awk -F',' '
        NR==1 && $1=="timestamp" { next }
        {
            count++
            cpu[count] = $3
            disk[count] = $5
            sum_cpu += $3
            sum_disk += $5
        }
        END {
            if (count == 0) {
                print "{\"mood\":\"Happy\",\"reason\":\"Gathering initial ocean data...\"}"
                exit
            }
            avg_cpu = sum_cpu / count
            avg_disk = sum_disk / count
            # Compare second half average vs first half average for trend
            half = int(count / 2)
            if (half < 1) half = 1
            first_cpu = 0; second_cpu = 0
            for (i=1; i<=half; i++) first_cpu += cpu[i]
            for (i=half+1; i<=count; i++) second_cpu += cpu[i]
            first_avg = first_cpu / half
            second_avg = (count - half > 0) ? second_cpu / (count - half) : first_avg
            slope = second_avg - first_avg
            projected_cpu = avg_cpu + (slope * 1.5)

            if (projected_cpu > 70) {
                printf("{\"mood\":\"Worried\",\"reason\":\"CPU rising fast (avg %.1f%%, trend +%.1f%%). Projected %.1f%% in 30m.\"}", avg_cpu, slope, projected_cpu)
            } else if (avg_disk < 18) {
                printf("{\"mood\":\"Worried\",\"reason\":\"Free disk trending low (%.1f%% left). Jeff will get hungry soon!\"}", avg_disk)
            } else {
                printf("{\"mood\":\"Happy\",\"reason\":\"Steady waters! Moving avg CPU %.1f%%, Disk free %.1f%%.\"}", avg_cpu, avg_disk)
            }
        }')
        echo "$PRED_JSON" > "$PRED_FILE"

        # Generate the styled last-hour HTML report (Requirement 7)
        awk -F',' '
        BEGIN {
            print "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><title>Jeff Hourly Report</title>"
            print "<style>body{font-family:sans-serif;background:#0b192c;color:#e0f2fe;padding:2rem;}"
            print "table{width:100%;border-collapse:collapse;margin-top:1rem;background:#1e3a5f;}"
            print "th,td{padding:10px;border:1px solid #38bdf8;text-align:center;}th{background:#0284c7;}</style></head><body>"
            print "<h1>🦈 Jeff the Land Shark — Last Hour Health Report</h1>"
            print "<table><tr><th>Time</th><th>CPU %</th><th>Mem %</th><th>Free Disk %</th><th>Load</th><th>Open Files</th></tr>"
        }
        NR > 1 {
            sum_cpu += $3; sum_mem += $4; sum_disk += $5; rows++
            if ($3 > max_cpu) max_cpu = $3
            last_rows[rows % 15] = "<tr><td>"$2"</td><td>"$3"%</td><td>"$4"%</td><td>"$5"%</td><td>"$6"</td><td>"$8"</td></tr>"
        }
        END {
            for (i=0; i<15; i++) if (last_rows[i] != "") print last_rows[i]
            print "</table>"
            if (rows > 0) {
                printf("<h3>Summary (%d samples): Avg CPU: %.1f%% | Peak CPU: %d%% | Avg Mem: %.1f%% | Avg Free Disk: %.1f%%</h3>", rows, sum_cpu/rows, max_cpu, sum_mem/rows, sum_disk/rows)
            }
            print "<p><a href=\"index.html\" style=\"color:#38bdf8;\">← Back to Live Jeff</a></p></body></html>"
        }' <(tail -n 720 "$HISTORY_FILE") > "$REPORT_FILE"
    fi
    sleep 15
done
