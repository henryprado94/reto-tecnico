#!/bin/sh
# Median time from `docker run` to the first successful /health, over 7 runs.
set -eu
measure() {
  image=$1 port=$2
  for _ in 1 2 3 4 5 6 7; do
    start=$(perl -MTime::HiRes=time -e 'printf "%.0f", time*1000')
    id=$(docker run -d -p 127.0.0.1:18999:"$port" \
      -e JWT_SECRET=local-demo-secret-change-me-before-deploying \
      -e AUTH_USERNAME=demo -e AUTH_PASSWORD=demo "$image")
    until curl -sf -o /dev/null http://127.0.0.1:18999/health; do sleep 0.01; done
    end=$(perl -MTime::HiRes=time -e 'printf "%.0f", time*1000')
    docker rm -f "$id" >/dev/null
    echo $((end - start))
  done | sort -n | sed -n 4p | xargs printf "$image cold start: %s ms\n"
  docker image inspect "$image" --format "$image size: {{.Size}}"
}
measure ms-matrix-qr 8080
measure ms-matrix-stats 3000
