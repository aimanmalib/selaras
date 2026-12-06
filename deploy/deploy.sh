#!/bin/bash
# deploy.sh — build and run the Selaras web container on this host behind Traefik.
#   bash deploy/deploy.sh            build at HEAD (git archive, so only committed files ship), probe, swap, verify
#   bash deploy/deploy.sh --status   live tag, previous tag, holder, public /healthz
#   bash deploy/deploy.sh --undur    go back to the image in deploy/PREVIOUS_TAG
#   bash deploy/deploy.sh --pegang   (re)create the stopped holder for the previous image
# Host values (name, limits, state folder) come from dalaman/pasang/hos.env when present; the defaults below are
# what this script uses without it. Rollback images are held by the stopped container selaras-pegang-undur and by
# the hourly host job (~/ops/depot/pegang-undur.conf line `selaras selaras`). Never prunes anything but old selaras tags.
set -euo pipefail
cd "$(dirname "$0")/.."

# shellcheck disable=SC1091
[ -f dalaman/pasang/hos.env ] && . dalaman/pasang/hos.env

NAME=selaras
HOLDER=selaras-pegang-undur
HOST_NAME="${SELARAS_HOST:-selaras.sasateguh.com}"
URL="https://$HOST_NAME"
ROUTE_SRC=deploy/selaras.traefik.yaml
ROUTE_DST=coolify-proxy:/traefik/dynamic/selaras.yaml
STATE_DIR="${SELARAS_STATE_DIR:-$PWD/state}"
MIN_FREE_GB="${MIN_FREE_GB:-20}"
CPUS="${SELARAS_CPUS:-1.0}"
MEMORY="${SELARAS_MEMORY:-384m}"
HEALTH_WAIT_S="${HEALTH_WAIT_S:-90}"
PUBLIC_TRIES="${PUBLIC_TRIES:-6}"     # a fresh route needs >= 3 x 10 s before it counts as failed
KEEP_TAGS="${KEEP_TAGS:-3}"
# With an Agent Vault key on this host, /cuba runs through the real vault (decision 0023): the image gets the SDK and
# the live container gets the key file as its environment. The key never enters the image, the repo or the logs.
AV_ENV="${SELARAS_AV_ENV:-$HOME/.config/selaras/av.env}"
AV_BUILD=() AV_RUN=()
if [ -r "$AV_ENV" ]; then
  AV_BUILD=(--build-arg AV_SDK=1 ${AV_SDK_SHA256:+--build-arg "AV_SDK_SHA256=$AV_SDK_SHA256"})
  AV_RUN=(--env-file "$AV_ENV" -e SELARAS_CUBA_PEMANDU=agentvault)
fi
LABELS=(--label sasateguh.projek=selaras --label entri=2026-agents-open-for-business --label entri.tamat=2027-01-15)

fail() { echo "deploy FAILED: $*" >&2; exit 1; }
step() { echo "· $*"; }
label() { docker inspect -f "{{index .Config.Labels \"$2\"}}" "$1" 2>/dev/null || true; }
RUN_FS=(--read-only --tmpfs /tmp:size=16m)
MOUNTS=(-v "$STATE_DIR/contoh:/app/state/contoh" -v "$STATE_DIR/lejar:/app/state/lejar:ro" -v "$STATE_DIR/kelulusan:/app/state/kelulusan")

hold() {
  local prev
  prev=$(cat deploy/PREVIOUS_TAG 2>/dev/null) || { echo "  no PREVIOUS_TAG (first deploy): nothing to hold"; return 0; }
  docker image inspect "$NAME:$prev" >/dev/null 2>&1 || { echo "WARNING: $NAME:$prev not on disk; --undur will fail" >&2; return 1; }
  docker rm -fv "$HOLDER" >/dev/null 2>&1 || true
  docker create --name "$HOLDER" --network none --restart no --label sasateguh.peranan=undur \
    --label "sasateguh.tag=$prev" "${LABELS[@]}" "$NAME:$prev" >/dev/null
  echo "  holder $HOLDER → $NAME:$prev"
}

status() {
  echo "live     : $(label "$NAME" sasateguh.tag || true) ($(docker inspect -f '{{.State.Health.Status}}' "$NAME" 2>/dev/null || echo absent))"
  echo "current  : $(cat deploy/CURRENT_TAG 2>/dev/null || echo -)"
  echo "previous : $(cat deploy/PREVIOUS_TAG 2>/dev/null || echo -) (holder: $(label "$HOLDER" sasateguh.tag))"
  echo "public   : $URL/healthz → $(curl -s -m 15 -o /dev/null -w '%{http_code}' "$URL/healthz" || echo 000)"
}

wait_healthy() {  # $1 = container
  local i s
  for i in $(seq "$((HEALTH_WAIT_S / 3))"); do
    s=$(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null || echo gone)
    [ "$s" = healthy ] && return 0
    [ "$s" = gone ] || [ "$s" = unhealthy ] && break
    sleep 3
  done
  echo "  $1 not healthy ($s); last log lines:" >&2
  docker logs --tail 20 "$1" >&2 2>&1 || true
  return 1
}

probe() {  # $1 = tag; run without a network, check it answers before anything is replaced
  local p="$NAME-probe"
  docker rm -fv "$p" >/dev/null 2>&1 || true
  docker run -d --name "$p" --network none "${RUN_FS[@]}" --cpus "$CPUS" --memory "$MEMORY" \
    -v "$STATE_DIR/contoh:/app/state/contoh:ro" "$NAME:$1" >/dev/null
  local ok=0
  wait_healthy "$p" || ok=1
  docker rm -fv "$p" >/dev/null 2>&1 || true
  return $ok
}

run_container() {  # $1 = tag
  docker rm -fv "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --network coolify --restart unless-stopped --cpus "$CPUS" --memory "$MEMORY" \
    "${RUN_FS[@]}" "${MOUNTS[@]}" "${AV_RUN[@]}" "${LABELS[@]}" --label "sasateguh.tag=$1" "$NAME:$1" >/dev/null
}

verify_public() {
  local i code
  for i in $(seq "$PUBLIC_TRIES"); do
    code=$(curl -s -m 20 -o /dev/null -w '%{http_code}' "$URL/healthz" || echo 000)
    echo "  [$i] $URL/healthz → $code"
    [ "$code" = 200 ] && return 0
    sleep 10
  done
  return 1
}

route() {
  [ -n "$(dig +short "$HOST_NAME" | head -1)" ] || fail "$HOST_NAME does not resolve; refusing to add a letsencrypt router"
  docker cp "$ROUTE_SRC" "$ROUTE_DST" >/dev/null
}

swap_to() {  # $1 = tag
  run_container "$1" && wait_healthy "$NAME" || return 1
  route
  verify_public
}

undur() {
  local prev
  prev=$(cat deploy/PREVIOUS_TAG 2>/dev/null) || fail "no deploy/PREVIOUS_TAG"
  docker image inspect "$NAME:$prev" >/dev/null 2>&1 || fail "$NAME:$prev not on disk"
  step "rolling back to $prev"
  swap_to "$prev" || fail "rollback image $prev did not come up"
  cp deploy/CURRENT_TAG deploy/FAILED_TAG 2>/dev/null || true
  echo "$prev" > deploy/CURRENT_TAG
  echo "rolled back to $prev"
}

prune_old() {
  local keep
  keep=$(printf '%s\n' "$(cat deploy/CURRENT_TAG 2>/dev/null)" "$(cat deploy/PREVIOUS_TAG 2>/dev/null)")
  docker image ls "$NAME" --format '{{.Tag}} {{.CreatedAt}}' | sort -k2 -r | awk '{print $1}' | tail -n +"$((KEEP_TAGS + 1))" |
    while read -r t; do
      grep -qx "$t" <<<"$keep" || docker image rm "$NAME:$t" >/dev/null 2>&1 || true
    done
}

deploy() {
  if docker inspect "$NAME" >/dev/null 2>&1 && [ "$(label "$NAME" sasateguh.projek)" != selaras ]; then
    fail "a container named $NAME exists and is not ours"
  fi
  local free
  free=$(df -BG --output=avail / | tail -1 | tr -dc 0-9)
  [ "$free" -ge "$MIN_FREE_GB" ] || fail "only ${free} GB free on / (need $MIN_FREE_GB)"
  [ -z "$(git status --porcelain -- src config locales public package.json package-lock.json deploy/Dockerfile)" ] ||
    echo "WARNING: uncommitted changes are NOT shipped (build uses git archive HEAD)" >&2
  local tag
  tag="$(git rev-parse --short=12 HEAD)"
  mkdir -p "$STATE_DIR/contoh" "$STATE_DIR/lejar" "$STATE_DIR/kelulusan"

  step "building $NAME:$tag from git archive HEAD (free ${free} GB)"
  git archive --format=tar HEAD | "$HOME/bin/bina-imej.sh" "${AV_BUILD[@]}" -f deploy/Dockerfile -t "$NAME:$tag" - || fail "image build"

  step "probing $NAME:$tag without a network"
  probe "$tag" || fail "new image did not become healthy; live container untouched"

  local live
  live=$(label "$NAME" sasateguh.tag)
  if [ -n "$live" ] && [ "$live" != "$tag" ]; then echo "$live" > deploy/PREVIOUS_TAG; fi

  step "swapping to $tag"
  if ! swap_to "$tag"; then
    echo "$tag" > deploy/FAILED_TAG
    [ -n "$live" ] && [ "$live" != "$tag" ] && { echo "$live" > deploy/CURRENT_TAG; undur; }
    fail "new container not reachable at $URL"
  fi
  echo "$tag" > deploy/CURRENT_TAG
  hold || true
  prune_old
  echo "deployed $NAME:$tag → $URL"
}

case "${1:-}" in
  "") deploy ;;
  --status) status ;;
  --undur) undur ;;
  --pegang) hold ;;
  *) echo "usage: bash deploy/deploy.sh [--status|--undur|--pegang]" >&2; exit 2 ;;
esac
