# Code smells and duplication, run on a copy: nothing is installed in the repos.
set -u
mkdir -p /w && cd /w && cp /r/quality/eslint.config.mjs . && echo '{"type":"module"}' > package.json
npm i --no-audit --no-fund eslint@9 @eslint/js@9 typescript@5 typescript-eslint eslint-plugin-sonarjs jscpd@4.0.5 >/dev/null 2>&1
cd /r && tar --exclude=node_modules --exclude=dist --exclude=build --exclude=coverage --exclude=.git \
  -cf - ms-matrix-qr ms-matrix-stats/src ms-matrix-stats/tests fe-matrix-dashboard/src fe-matrix-dashboard/tests integration-tests performance-tests | tar -xf - -C /w
cd /w
echo "--- code smells (eslint + sonarjs)"
npx eslint ms-matrix-stats fe-matrix-dashboard integration-tests performance-tests && echo "0 problems"
echo "--- duplication (jscpd)"
npx jscpd --min-lines 5 --min-tokens 50 --threshold 0 --format "go,typescript,tsx" --reporters console \
  ms-matrix-qr ms-matrix-stats fe-matrix-dashboard integration-tests performance-tests
