#!/bin/sh
set -e

# Read command and directory from Supervisor config
CONFIG_FILE=/app/etc/supervisor/conf.d/supervisord.conf
if [ ! -f "$CONFIG_FILE" ]; then
    echo "Supervisor config $CONFIG_FILE not found, exiting"
    exit 1
fi

# Extract backend section and get command and directory
BACKEND_SECTION=$(sed -n '/^\[program:backend\]/,/^\[/p' "$CONFIG_FILE" | grep -v '^\[program:backend\]' | grep -v '^\[')
COMMAND=$(echo "$BACKEND_SECTION" | grep -E '^\s*command=' | cut -d'=' -f2-)
DIRECTORY=$(echo "$BACKEND_SECTION" | grep -E '^\s*directory=' | cut -d'=' -f2-)

# Remove --reload flag if present
COMMAND=$(echo "$COMMAND" | sed 's/--reload//g')

# The sandbox wraps programs in emergent-env-exec (tmpfs secrets); deployed apps get env from k8s.
case "$COMMAND" in emergent-env-exec\ *|*/emergent-env-exec\ *) COMMAND=${COMMAND#*emergent-env-exec };; esac

# Normalize COMMAND: strip any directory prefix from the executable
first_token=${COMMAND%% *}
rest=${COMMAND#"$first_token"}
COMMAND="${first_token##*/}${rest}"

if [ -z "$COMMAND" ]; then
    echo "Backend command not found in supervisor config, exiting"
    exit 1
fi

if [ -z "$DIRECTORY" ]; then
    echo "Backend directory not found in supervisor config, using default /app/backend"
    DIRECTORY="/app/backend"
fi

echo "Starting FastAPI backend: $COMMAND in $DIRECTORY"
cd "$DIRECTORY" || cd /app/backend
# setsid gives the backend its own process group (id = BACKEND_PID), so the drain stops every process the command
# starts, whatever its shape (FOO=bar cmd, a && b, a | b). A shell given one simple command execs it, so without
# setsid TERM still reaches a simple backend directly.
if command -v setsid >/dev/null 2>&1; then
    setsid "${BASH:-sh}" -c "$COMMAND" &
    BACKEND_PID=$!
    BACKEND_GROUP=-$BACKEND_PID
else
    "${BASH:-sh}" -c "$COMMAND" &
    BACKEND_PID=$!
    BACKEND_GROUP=$BACKEND_PID
fi

# Start nginx now; the k8s startupProbe (/health) owns readiness. The old
# fixed `sleep 30` gate delayed :8080 and could exit before nginx bound.
nginx -g 'daemon off;' &
NGINX_PID=$!

# SIGTERM drains: nginx stops taking connections and finishes in-flight requests, then the backend stops.
# DRAIN_SECONDS bounds the nginx drain so the pod's grace (45s after a 15s preStop when autoscaled) covers the rest.
drain() {
    kill -QUIT $NGINX_PID 2>/dev/null || true
    waited=0
    while kill -0 $NGINX_PID 2>/dev/null && [ "$waited" -lt "${DRAIN_SECONDS:-20}" ]; do
        sleep 1
        waited=$((waited + 1))
    done
    kill -TERM $NGINX_PID $BACKEND_GROUP 2>/dev/null || true
    wait $NGINX_PID $BACKEND_PID 2>/dev/null || true
    # A compound command's processes outlive its shell; give them the same bound to exit.
    waited=0
    while kill -0 $BACKEND_GROUP 2>/dev/null && [ "$waited" -lt "${DRAIN_SECONDS:-20}" ]; do
        sleep 1
        waited=$((waited + 1))
    done
    exit 0
}
trap drain TERM INT

# Check if processes are still running
while kill -0 $BACKEND_PID 2>/dev/null && kill -0 $NGINX_PID 2>/dev/null; do
    sleep 1
done

# If we get here, one of the processes died
if kill -0 $BACKEND_PID 2>/dev/null; then
    echo "Nginx died, shutting down backend..."
    kill $BACKEND_PID
else
    echo "Backend died, shutting down nginx..."
    kill $NGINX_PID
fi

exit 1