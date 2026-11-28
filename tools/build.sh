#!/usr/bin/env bash
# 원본(tools/src) + 조립 부품(tools/build) → 저장소 맨 위의 7개 페이지를 다시 만듭니다.
# 사용: bash tools/build.sh
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
B="$ROOT/tools/build"; SRC="$ROOT/tools/src"
cd "$ROOT"
py() { python3 -I "$B/$1" "${@:2}"; }
py extract.py    "$SRC/original-index.html" egg-out.html
py extract_in.py "$SRC/original-index.html" egg-in.html
py patch_in_pallet.py egg-in.html
for p in out in; do py patch_common.py egg-$p.html $p; py patch_server.py egg-$p.html $p; py patch_stock.py egg-$p.html $p "$B"; done
py build_stock.py "$SRC/original-index.html" egg-out.html egg-stock.html "$B"
for p in out in; do py patch_report.py egg-$p.html $p "$B"; done
py build_check.py "$SRC/original-index.html" egg-out.html egg-check.html "$B"
for p in out in stock check; do py patch_header.py egg-$p.html $p "$B"; done
for p in out in stock check; do py patch_perm.py egg-$p.html $p; done
for p in out in stock check; do py patch_auth.py egg-$p.html $p; done
py build_ext.py "$SRC/original-car.html"     car.html     car     "$B"
py build_ext.py "$SRC/original-partner.html" partner.html partner "$B"
py build_ext.py "$SRC/original-farm.html"    farm.html    farm    "$B"
echo "빌드 완료"
