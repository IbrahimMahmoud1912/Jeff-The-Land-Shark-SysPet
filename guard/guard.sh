#!/bin/bash

FILE="$HOME/jeff/DESIGN.md"
HASH_FILE="$HOME/jeff/guard/hash.txt"
ALERT_FILE="$HOME/jeff/data/alerts.log"
PORTS_FILE="$HOME/jeff/guard/ports.txt"
CPU_LIMIT=50
KNOWN_PROCS="bash sh sleep awk sed grep ss sha256sum"

if [ ! -f "$HASH_FILE" ]; then
    sha256sum "$FILE" > "$HASH_FILE"
    echo "Saved initial hash."
fi

if [ ! -f "$PORTS_FILE" ]; then
    ss -tuln | awk 'NR>1 {print $5}' | sed -E 's/.*://' | sort -u > "$PORTS_FILE"
    echo "Saved initial ports."
fi

while true; do
    current=$(sha256sum "$FILE" | awk '{print $1}')
    saved=$(awk '{print $1}' "$HASH_FILE")

    if [ "$current" != "$saved" ]; then
        time_now=$(date +%H:%M:%S)
        epoch_now=$(date +%s)
        echo "$time_now|$epoch_now|SCARED|file_changed:$FILE" >> "$ALERT_FILE"
        echo "ALERT: $FILE changed -> SCARED"
    else
        echo "OK: no change"
    fi

    current_ports=$(ss -tuln | awk 'NR>1 {print $5}' | sed -E 's/.*://' | sort -u)

    while read -r port; do
        if [ -n "$port" ] && ! grep -qx "$port" "$PORTS_FILE"; then
            time_now=$(date +%H:%M:%S)
            epoch_now=$(date +%s)
            echo "$time_now|$epoch_now|SCARED|new_port:$port" >> "$ALERT_FILE"
            echo "ALERT: new port $port -> SCARED"
        fi
    done <<< "$current_ports"

    while read -r pid cpu comm; do
        [ -z "$pid" ] && continue
        cpu_int=${cpu%.*}
        [ -z "$cpu_int" ] && cpu_int=0

        is_known=0
        for k in $KNOWN_PROCS; do
            if [ "$comm" = "$k" ]; then
                is_known=1
                break
            fi
        done

        if [ "$is_known" -eq 0 ] && [ "$cpu_int" -gt "$CPU_LIMIT" ]; then
            time_now=$(date +%H:%M:%S)
            epoch_now=$(date +%s)
            echo "$time_now|$epoch_now|SCARED|high_cpu:$comm(${cpu}%)" >> "$ALERT_FILE"
            echo "ALERT: high CPU unknown process $comm (${cpu}%) -> SCARED"
        fi
    done < <(ps -eo pid,%cpu,comm --no-headers)

    sleep 5
done
