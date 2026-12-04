# Promote what is on staging to production (shareanything.top).
# Run from the repo root once staging looks good:  powershell -File deploy/promote.ps1
# Fast-forward only: production never gets a commit that staging didn't have first.
$ErrorActionPreference = "Stop"

if (git status --porcelain) { throw "Commit or put away your changes first." }
$branch = git rev-parse --abbrev-ref HEAD

git fetch origin
git checkout production
git merge --ff-only origin/staging
git push origin production
git checkout $branch

Write-Host "Production is now at staging's commit. Watch it: gh run watch (or GitHub → Actions)."
