#!/usr/bin/env bash
# 서버 업로드용 dist/egg-upload.zip 을 만듭니다. (압축을 풀면 egg 폴더 하나)
# car_api.php 는 저장소에 비밀번호 자리표시만 있어서 기본으로 빼요(서버의 진짜 파일 보호).
# 진짜 파일을 넣고 싶으면 tools/private/car_api.php 에 두세요(git에 안 올라감).
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
D="$ROOT/dist"; rm -rf "$D"; mkdir -p "$D/egg/fonts"
cd "$ROOT"
cp egg-out.html egg-in.html egg-check.html egg-stock.html car.html partner.html farm.html index.html egg_api.php "$D/egg/"
cp fonts/* "$D/egg/fonts/"
cp tools/src/README-upload.txt "$D/egg/README.txt"
if [ -f tools/private/car_api.php ]; then cp tools/private/car_api.php "$D/egg/car_api.php"; echo "진짜 car_api.php 포함"; else echo "car_api.php 제외(서버 것 유지)"; fi
cd "$D" && python3 -I -c "import shutil; shutil.make_archive('egg-upload','zip','.','egg')"
echo "완료: $D/egg-upload.zip"
