# 0009 — First deploy: one container, Traefik file route, held rollback image

Date: 2026-12-04 · Status: accepted

## Context
The demo has to answer at `https://selaras.sasateguh.com` on a host shared with many other sites. The plan asks for a
`node:22-slim` image built off-host, a CPU cap, entry labels, a held rollback image and no host paths in the script.

## Decision
- `deploy/Dockerfile` is two-stage: TypeScript is compiled inside the build, the runtime stage keeps only production
  dependencies plus the files the server reads (`dist/`, `src/web/paparan/`, `public/`, `config/`, `locales/`).
- `deploy/deploy.sh` builds from `git archive HEAD` through the host build wrapper (Depot), probes the new image with no
  network, then swaps. The public check retries 6 × 10 s before it counts as failed; a failed swap rolls back.
- The container runs read-only, `--cpus=1.0`, labelled `entri=2026-agents-open-for-business` and
  `entri.tamat=2027-01-15`. Only `state/contoh` (read-write) and `state/lejar` (read-only) are mounted.
- Routing is a Traefik dynamic file (`deploy/selaras.traefik.yaml`), copied into the proxy only after the name resolves.
  HTML is already `no-transform`, so the `compress` middleware only touches CSS, JS and JSON.
- The previous image is held by the stopped container `selaras-pegang-undur`, and the hourly host job holds it too
  (`selaras-undur`). Two holders of one image cost no disk. Tag files (`deploy/*_TAG`) are host state and are not tracked.
- Host-specific values (name, limits, state folder) are overridable from `dalaman/pasang/hos.env`.

## Rollback
`bash deploy/deploy.sh --undur` switches back to the held image. Removing the site means deleting the container, the
holder and `selaras.yaml` from the proxy's dynamic folder.
