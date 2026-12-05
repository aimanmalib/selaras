#!/usr/bin/env bash
# Selaras demo in one command, Docker only: the dashboard, the public ledger, the proof page and the demo shop
# (Warung Contoh), with the fake vault driver. SIMULATION, NO KEYS: nothing is paid, nothing is signed, no real site is touched.
#
#   demo/run.sh                 build the image from this checkout, then serve on http://localhost:8080
#   SELARAS_DEMO_PORT=9000 demo/run.sh
#   SELARAS_DEMO_IMAGE=<image> demo/run.sh   use an image you already have instead of building
#   SELARAS_DEMO_CHECK=1 demo/run.sh         open the main pages once, print their status codes, then stop
#
# Ctrl-C stops it; the container is removed whether it started or failed.
set -euo pipefail

cd "$(dirname "$0")/.."
PORT="${SELARAS_DEMO_PORT:-8080}"
NAME="selaras-demo-$$"
IMAGE="${SELARAS_DEMO_IMAGE:-}"

command -v docker >/dev/null || { echo "demo: Docker is needed (https://docs.docker.com/get-docker/)" >&2; exit 2; }

cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM

if [ -z "$IMAGE" ]; then
  IMAGE="selaras-demo:local"
  echo "demo: building $IMAGE from deploy/Dockerfile (a few minutes the first time)"
  docker build -q -t "$IMAGE" -f deploy/Dockerfile . >/dev/null
fi

echo "demo: SIMULATION, NO KEYS. Fake vault driver; no payment, no signature, no real website."
docker run -d --name "$NAME" --cpus=1.0 --read-only --tmpfs /app/state:uid=1000,gid=1000 --tmpfs /tmp \
  -e SELARAS_CUBA_PEMANDU=palsu -p "127.0.0.1:${PORT}:3000" "$IMAGE" >/dev/null

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/healthz" >/dev/null 2>&1; then
    echo "demo: ready on http://localhost:${PORT}"
    if [ "${SELARAS_DEMO_CHECK:-}" = "1" ]; then
      rc=0
      for p in / /ms /cuba /contoh /lejar /bukti; do
        code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}${p}")"
        echo "demo: ${p} ${code}"
        [ "$code" = "200" ] || rc=1
      done
      exit "$rc"
    fi
    echo "      /cuba    run the agent once on the demo shop"
    echo "      /contoh  the demo shop's public page"
    echo "      /lejar   the ledger   ·   /bukti  the proof page"
    echo "demo: Ctrl-C to stop"
    docker logs -f "$NAME" >/dev/null 2>&1 || true
    exit 0
  fi
  if [ "$(docker inspect -f '{{.State.Running}}' "$NAME" 2>/dev/null)" != "true" ]; then break; fi
  sleep 1
done
echo "demo: the server did not answer on port ${PORT}; last log lines:" >&2
docker logs --tail 20 "$NAME" >&2 || true
exit 1
