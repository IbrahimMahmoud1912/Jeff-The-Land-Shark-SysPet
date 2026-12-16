#!/bin/bash

FILE="$HOME/jeff/DESIGN.md"
HASH_FILE="$HOME/jeff/guard/hash.txt"
ALERT_FILE="$HOME/jeff/data/alerts.log"
PORTS_FILE="$HOME/jeff/guard/ports.txt"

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

    sleep 5
done
