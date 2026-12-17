#!/bin/sh
# Full quality and security check. Requires the images built: docker compose build
cd "$(dirname "$0")/.." || exit 1
# Git Bash on Windows rewrites container paths unless told not to, and Docker
# needs the Windows form of the project folder (pwd -W).
export MSYS_NO_PATHCONV=1
root=$(pwd -W 2>/dev/null || pwd)

echo "=== Go: lint and known vulnerabilities"
docker run --rm -v "$root/ms-matrix-qr":/src:ro -v gobin:/go/bin -v gomod:/go/pkg/mod -w /src -e CGO_ENABLED=0 golang:1.27-alpine sh -c '
  [ -x /go/bin/golangci-lint ] || go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@latest
  [ -x /go/bin/govulncheck ] || go install golang.org/x/vuln/cmd/govulncheck@latest
  /go/bin/golangci-lint run ./... && /go/bin/govulncheck ./...'

echo "=== TypeScript and Go: smells and duplication"
docker run --rm -v "$root":/r:ro node:24-alpine sh /r/quality/code-smells-and-duplication.sh

for app in ms-matrix-stats fe-matrix-dashboard; do
  echo "=== $app: npm audit"
  docker run --rm -v "$root/$app":/app:ro -w /app node:24-alpine npm audit
done

for image in ms-matrix-qr ms-matrix-stats fe-matrix-dashboard; do
  echo "=== $image: image scan (trivy)"
  docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v trivycache:/root/.cache \
    aquasec/trivy:latest image -q --scanners vuln "$image"
done
