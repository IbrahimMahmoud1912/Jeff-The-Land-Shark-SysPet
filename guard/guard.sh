#!/bin/bash
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HASH_FILE="$PROJECT_DIR/guard/hash.txt"
ALERT_FILE="$PROJECT_DIR/data/alerts.log"
PORTS_FILE="$PROJECT_DIR/guard/ports.txt"
AUTH_LOG="/var/log/auth.log"

CPU_LIMIT=50
INTERVAL=5
KNOWN_PROCS="bash sh sleep awk sed grep yes ps sha256sum"

# Important project files to watch (unmatched globs and missing files are skipped)
WATCH_FILES=(
    "$PROJECT_DIR/DESIGN.md"
    "$PROJECT_DIR/README.md"
    "$PROJECT_DIR/AI_LOG.md"
    "$PROJECT_DIR/guard/guard.sh"
    "$PROJECT_DIR/evidence/bug-stories.md"
    "$PROJECT_DIR/evidence/decisions.md"
    "$PROJECT_DIR"/collector/*.sh
    "$PROJECT_DIR"/brain/*.sh
    "$PROJECT_DIR"/brain/*.awk
    "$PROJECT_DIR"/brain/*.js
    "$PROJECT_DIR"/web/*.html
    "$PROJECT_DIR"/web/*.css
    "$PROJECT_DIR"/web/*.js
)

mkdir -p "$(dirname "$HASH_FILE")" "$(dirname "$ALERT_FILE")" "$(dirname "$PORTS_FILE")"

log_alert() {
    local detail="$1"
    local epoch_now
    local time_now
    epoch_now=$(date +%s)
    time_now=$(date -d "@$epoch_now" +%H:%M:%S)
    echo "$time_now|$epoch_now|SCARED|$detail" >> "$ALERT_FILE"
    echo "ALERT: $detail -> SCARED"
    alert_fired=1
}

get_ports() {
    ss -Htuln | awk '{print $5}' | grep -oE '[0-9]+$' | sort -un
}

count_failed_logins() {
    local pattern="Failed password|authentication failure|FAILED SU"
    if [ "$AUTH_MODE" = "file" ]; then
        grep -cE "$pattern" "$AUTH_LOG" 2>/dev/null || true
    elif [ "$AUTH_MODE" = "journal" ]; then
        journalctl -b -q --facility=auth,authpriv --no-pager 2>/dev/null | grep -cE "$pattern" || true
    else
        echo 0
    fi
}

# Pick the failed-login source available on this machine
AUTH_MODE="none"
can_read_journal=0
if [ "$(id -u)" -eq 0 ] || id -nG | grep -qwE "adm|systemd-journal"; then
    can_read_journal=1
fi

if [ -r "$AUTH_LOG" ]; then
    AUTH_MODE="file"
    echo "Failed logins: reading $AUTH_LOG"
elif [ "$can_read_journal" -eq 1 ] \
    && command -v journalctl >/dev/null 2>&1 \
    && journalctl -b -n 1 --facility=auth,authpriv --no-pager >/dev/null 2>&1; then
    AUTH_MODE="journal"
    echo "Failed logins: reading journalctl (auth/authpriv)"
else
    echo "WARNING: Cannot read $AUTH_LOG or journalctl auth logs. Failed-login check disabled."
fi

# Save baseline hashes for every existing important file
if [ ! -s "$HASH_FILE" ]; then
    : > "$HASH_FILE"
    for f in "${WATCH_FILES[@]}"; do
        if [ -f "$f" ]; then
            sha256sum "$f" >> "$HASH_FILE"
        fi
    done
    count=$(wc -l < "$HASH_FILE")
    echo "Saved initial hashes for $count file(s)."
fi

# Save baseline listening ports
if [ ! -s "$PORTS_FILE" ]; then
    get_ports > "$PORTS_FILE"
    echo "Saved initial ports."
fi

last_failed=$(count_failed_logins)
[ -z "$last_failed" ] && last_failed=0

alerted_files=""
alerted_ports=""
alerted_pids=""

while true; do
    alert_fired=0

    # 1. File integrity check (all hashed project files)
    new_alerted_files=""
    while read -r saved_hash filepath; do
        [ -z "$saved_hash" ] && continue

        if [ ! -f "$filepath" ]; then
            new_alerted_files="${new_alerted_files}|$filepath:missing|"
            case "$alerted_files" in
                *"|$filepath:missing|"*) ;;
                *) log_alert "file_missing:$filepath" ;;
            esac
            continue
        fi

        current_hash=$(sha256sum "$filepath" | awk '{print $1}')
        if [ "$current_hash" != "$saved_hash" ]; then
            new_alerted_files="${new_alerted_files}|$filepath:$current_hash|"
            case "$alerted_files" in
                *"|$filepath:$current_hash|"*) ;;
                *) log_alert "file_changed:$filepath" ;;
            esac
        fi
    done < "$HASH_FILE"
    alerted_files="$new_alerted_files"

    # 2. Failed logins check
    if [ "$AUTH_MODE" != "none" ]; then
        failed_now=$(count_failed_logins)
        [ -z "$failed_now" ] && failed_now=0

        if [ "$failed_now" -gt "$last_failed" ]; then
            diff_count=$((failed_now - last_failed))
            log_alert "failed_logins:$diff_count"
        fi
        last_failed="$failed_now"
    fi

    # 3. New listening ports check
    current_ports=$(get_ports)
    new_alerted_ports=""
    while read -r port; do
        [ -z "$port" ] && continue
        if ! grep -Fqx "$port" "$PORTS_FILE"; then
            new_alerted_ports="$new_alerted_ports $port"
            case " $alerted_ports " in
                *" $port "*) ;;
                *) log_alert "new_port:$port" ;;
            esac
        fi
    done <<< "$current_ports"
    alerted_ports="$new_alerted_ports"

    # 4. Unknown high-CPU process check
    new_alerted_pids=""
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
            new_alerted_pids="$new_alerted_pids $pid"
            case " $alerted_pids " in
                *" $pid "*) ;;
                *) log_alert "high_cpu:$comm(pid=$pid,${cpu}%)" ;;
            esac
        fi
    done < <(LC_ALL=C ps -eo pid,%cpu,comm --no-headers)
    alerted_pids="$new_alerted_pids"

    if [ "$alert_fired" -eq 0 ]; then
        echo "OK: all checks clear"
    fi

    sleep "$INTERVAL"
done
