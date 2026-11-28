# 계란 입출고 관리 앱 — 설계도 노트

## 사용자에 대해
- 산란농장에서 계란을 납품하는 현장 직원이고 프로그래밍은 처음 배우는 중이에요. **답변은 쉬운 한국어로 짧게** 해 주세요.
- **변경하기 전에 먼저 보고하고, 승인받은 뒤에 고칩니다.** (작은 요청도 디자인이나 기능을 마음대로 바꾸지 않음)
- 크레딧을 아껴야 해요. 테스트는 바뀐 부분만 돌리고, 전체 시뮬레이션은 요청이 있을 때만 해요.

## 서비스
- 주소: http://haramsky.com/egg/ (TV 화면: `?mode=tv`). 카페24 호스팅, WinSCP(SFTP)로 `/www/egg/`에 업로드해요.
- `www` 맨 위는 워드프레스예요(`index.php`가 우선). 첫 주소로 열리게 하려면 `.htaccess` 규칙이 필요해요(아직 적용 안 됨).
- 서버 데이터: `egg/egg_data/db.php` (JSON. 맨 앞에 `<?php exit; ?>` 보호 줄), 자동 백업 `egg_data/backup/`(14일 보관). 차량 데이터는 `car_data/`.

## 파일 역할 (저장소 맨 위 = 서버에 올리는 결과물)
| 파일 | 화면 | 대표 색 |
|---|---|---|
| egg-out.html | 출고 | #1D4ED8 |
| egg-check.html | 검수 (출고 → 검수 → 승인) | #0E7490 |
| egg-in.html | 입고 (파렛트 수량 포함) | #047857 |
| egg-stock.html | 재고 대시보드 / TV / 다크 모드 | #4338CA |
| car.html + car_api.php | 차량 | #6941C6 |
| partner.html | 입고농장 | — |
| farm.html | 산란 예측 | #B54708 |
| egg_api.php | 입출고 서버(로그인, 권한, 저장, 백업) | |
| index.html | egg-stock.html로 이동 | |
| fonts/ | Pretendard 일부 글자만 담은 woff2 + 라이선스 | |

- **맨 위의 html 파일은 직접 고치지 마세요.** 조립 도구가 만든 결과물이라 다시 빌드하면 덮어써져요. 고칠 때는 `tools/build/`의 부품이나 패치를 수정한 뒤 빌드해요.
- `car_api.php`의 비밀번호는 자리표시('여기를-바꾸세요')예요. **저장소가 공개 상태이니 진짜 비밀번호는 절대 커밋하지 마세요.**

## 빌드와 업로드
```bash
bash tools/build.sh      # tools/src 원본 + tools/build 부품 → 7개 html 다시 생성
bash tools/package.sh    # dist/egg-upload.zip (압축을 풀면 egg 폴더 하나)
```
- `package.sh`는 `car_api.php`를 기본으로 빼요(서버의 진짜 파일 보호). 넣으려면 `tools/private/car_api.php`에 두면 돼요(gitignore 처리됨).
- 사용자 업로드 방법: 압축을 풀고 **egg 폴더 안의 내용을** `/www/egg/`에 덮어써요. `egg_data`, `car_data`는 지우지 않아요. 폴더가 `/www/egg/egg/`처럼 이중으로 들어가는 실수를 조심해요.

## 조립 순서 (tools/build.sh)
1. `extract.py` / `extract_in.py`: 원본 index.html에서 출고와 입고를 떼어 냄 → `patch_in_pallet.py`(입고 파렛트)
2. 출고, 입고에 `patch_common` → `patch_server`(서버 저장) → `patch_stock`(재고 연결)
3. `build_stock.py`(재고 화면, dash.js/css) → `patch_report.py`(보고서: 인쇄, CSV, PDF)
4. `build_check.py`(검수 화면, check.js/css)
5. 4개 화면에 `patch_header`(헤더, 아이콘, 하단 탭바: shell/design) → `patch_perm`(권한 버튼) → `patch_auth`(회사 코드, 로그인 유지)
6. `build_ext.py` × 3: car, partner, farm (ext.css, farm_server.js)
- 공통 부품: shared.*, report.*, shell.*(탭바, 더보기 시트, 모달 ✕, 뒤로가기), design.*(폰트, 색, 이모지 제거), preview.*, icons.py(선 SVG 아이콘)
- 패치는 `rep(old,new)`로 **정확히 찾아 바꾸는** 방식이에요. 바꿀 위치를 못 찾으면 멈추므로 원본 문자열을 정확히 맞춰야 해요.

## 로그인과 권한 구조
- 처음 접속하면 **회사 코드**(기본값 1234)를 입력 → 보기 모드(guest). 저장처럼 권한이 필요한 동작을 할 때만 "로그인할까요?"를 물어요(`needPerm`/`needAdmin` → `askLogin`).
- 직원 로그인은 이름 + 비밀번호(PIN), 관리자 기본 비밀번호는 0000. 토큰은 localStorage에 저장되고 90일 동안 유지돼요. 로그아웃하면 guest로 돌아가요.
- 권한 종류 — 보기: out, check, in, stock, car, partner, farm / 동작: save, edit, inspect, approve, delete, print, carlog, caredit, partnernews, partneredit, farmedit. **권한 검사는 서버에서도 해요.**
- 그 밖에: 계정별 잠금, 기기 목록과 원격 로그아웃, 감사 로그, rev 폴링(바뀐 것이 있을 때만 load), 목록은 days:62만 불러옴.
- egg_api.php 동작: load, rev, add, update, delete, inspect, approve, approveall, clear(오늘 승인 전 것만), adjust, deladjust, setmenu, renameitem, users, usersave, staffnames, setpw, setviewcode, setsettings, devices, devicekill, logout, log, backup, restore, farmload, farmsave, vehicles
- car_api.php는 `X-Egg-Token`을 받아 egg 세션으로 인증해요(egg 사용자가 있으면 PIN은 쓰지 않음).

## 디자인 원칙
- 흰 카드, 화면별 대표 색, Pretendard 폰트, 이모지 없음, 선 아이콘. "유아틱한" 디자인은 피해요.
- 하단 탭바 5개: 출고 · 검수 · 입고 · 재고 · 더보기(차량, 입고농장, 산란 예측).
- PDF: jspdf 2.5.1 + html2canvas 1.4.1(cdnjs). 섹션 단위로 페이지를 나누고, 합계가 다른 페이지로 갈라지지 않게 해요. 칩 요소는 inline-block을 써요.

## 남은 일 (사용자 쪽)
- www 맨 위에 남아 있는 옛 파일(car.html, partner.html, farm.html, car_api.php, car_data) 정리
- 첫 주소용 `.htaccess` 적용, 관리자 비밀번호와 회사 코드 변경
- 로그인 화면 개선은 사용자가 다시 꺼낼 때 논의
