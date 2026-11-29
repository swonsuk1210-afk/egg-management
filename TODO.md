# 다음에 할 일 (2026-11-30 메모)

## 회사에서 실제로 쓰기 전에
- [ ] 거래처·미수금·단가표(manage_data)도 **매일 자동 백업** (egg_data 처럼 최근 14일 보관)
- [ ] 실시간 서버 저장 점검: 여러 사람이 동시에 써도 기록이 안 꼬이고 바로 서버에 저장되는지 확인
- [ ] egg_api.php 에서 직원에게 **자기 자료만** 보내기 (지금은 화면에서만 숨김)
- [ ] 검수 화면(egg-check.html)도 "내 것만 보기" 규칙 맞추기
- [ ] 로그인 창에서 이름이 미리 골라지지 않게 (같은 이름으로 잘못 로그인 방지)

## 서버 구조 (중요)
- 진짜 사이트: `www/egg/` → 주소 `haramsky.com/egg/`
- 기록 폴더: `www/egg/egg_data`(입출고·직원), `www/egg/car_data`(차량), `www/egg/manage_data`(거래처)
- `www` 바로 아래의 egg_data·car_data·fonts 는 실수로 올린 복사본 (11-30 확인: db.php 동일)
- 관리자 페이지: `manage.html` + `manage_api.php` (admin.html 은 원래 "관리자 설정" 페이지라 이름 겹치면 안 됨)
- 안 쓰는 옛 파일: `www/egg/client_api.php`, `www/egg/data/` (나중에 정리)
