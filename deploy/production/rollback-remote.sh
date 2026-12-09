#!/usr/bin/env bash
# Runs the existing rollback on the production server over SSH (CI: deploy.yml, operation "rollback-production").
# It's exactly `bash deploy/production/blue-green.sh rollback` in the CI deploy folder; that script isn't changed.
# Exits non-zero if the rollback fails; the workflow still purges the cache afterwards and reports what happened.
set -euo pipefail

: "${SSH_HOST:?SSH_HOST is not set}"
: "${SSH_USER:?SSH_USER is not set}"
PORT="${SSH_PORT:-22}"
PATH_ON_SERVER="${PATH_ON_SERVER:-/home/shareanytop/htdocs/shareanything.top}"

# The status line afterwards is for the log only: if it fails, the rollback has still happened.
# SWITCH_LOG (set in CI): also keep a copy of the output there, for production-report.sh. pipefail keeps ssh's status.
ssh -p "$PORT" -o StrictHostKeyChecking=yes "${SSH_USER}@${SSH_HOST}" \
  "cd '${PATH_ON_SERVER}' && bash deploy/production/blue-green.sh rollback && { bash deploy/production/blue-green.sh status || true; }" 2>&1 \
  | tee "${SWITCH_LOG:-/dev/null}"
