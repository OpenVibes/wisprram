#!/usr/bin/env bash
# Rebuild client/resources/offline/tinyasr.wasm, the offline speech engine, from its source.
#   scripts/build-tinyasr.sh            # needs git, curl and Rust (rustup); about a minute
# tinyasr is Apache-2.0: https://github.com/dkaraush/tinyasr. Only its source is fetched, not its 1.3 GB of models.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMMIT="c2e03f26442ab2e4b9e14c3919a85eede2f86d84"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

git -C "$WORK" init -q
git -C "$WORK" remote add origin https://github.com/dkaraush/tinyasr
git -C "$WORK" sparse-checkout set --no-cone '/Cargo.toml' '/LICENSE' '/README.md' '/src/' '/include/' '/web/wasm/'
git -C "$WORK" fetch -q --depth 1 --filter=blob:none origin "$COMMIT"
git -C "$WORK" checkout -q FETCH_HEAD

rustup target add wasm32-unknown-unknown
# Relaxed SIMD is in every Chromium that Electron ships. The remap keeps local paths out of the binary.
RUSTFLAGS="-C target-feature=+simd128,+relaxed-simd -C strip=symbols --remap-path-prefix=$HOME=/build --remap-path-prefix=$WORK=/tinyasr" \
  cargo build --release --target wasm32-unknown-unknown --manifest-path "$WORK/web/wasm/Cargo.toml"
OUT="$ROOT/client/resources/offline"
install -m 644 "$WORK/web/wasm/target/wasm32-unknown-unknown/release/tinyasr_web.wasm" "$OUT/tinyasr.wasm"
install -m 644 "$WORK/LICENSE" "$OUT/LICENSE-tinyasr.txt"
ls -l "$OUT/tinyasr.wasm"
