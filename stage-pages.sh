#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out="${1:-$PWD/public}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
runtime="$(awk '/\.wasm$/ { sub(/\.wasm$/, "", $2); print $2 }' runtime.sha256)"
while read -r checksum asset; do
  curl --fail --silent --show-error --location --retry 3 \
    "https://vial.rocks/$asset" -o "$out/$asset"
done < runtime.sha256
(cd "$out" && sha256sum --check) < runtime.sha256

cp src/{bluetooth.js,demo.js,isolation-worker.js,icon.png} "$out/"
sed -e "s/@UNIQVER@/${runtime#main-}/g" \
  -e "s/@VIAL_VER@/e42622c352b69eff523a467718db487ab9c9cbf2/g" \
  -e "s/@WEB_VER@/$(git rev-parse --short HEAD)/g" \
  -e "s/@VIA_STACK_VER@/3bcf423c970300722a04113de1d20c901b177e42/g" \
  src/index.html > "$out/index.html"
python3 src/demo/prepare.py "$out/keyball61-demo.lzma"
cp src/demo/LICENSE "$out/keyball61-LICENSE.txt"
touch "$out/.nojekyll"
