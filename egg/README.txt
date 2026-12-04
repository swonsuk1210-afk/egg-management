계란 입출고 관리 - 설치 (WinSCP)  · 2026-11-29 최신판
=================================================
1. 이 egg 폴더 안의 파일들을 서버 www/egg 안에 올리기 (덮어쓰기).
   ※ egg_data, car_data 폴더는 절대 지우지 마세요 (실제 기록).
   ※ car_api.php 는 이 묶음에 없습니다 → 서버에 있는 것을 그대로 쓰세요 (비밀번호가 들어 있음).
2. 주소: http://haramsky.com/egg/   (TV: http://haramsky.com/egg/?mode=tv)
3. 처음 값: 회사 코드 1234 / 관리자 비밀번호 0000
   → 관리자 로그인 → 사람 아이콘 → [비밀번호 · 회사 코드 변경] 에서 꼭 바꾸기
4. 직원 관리: [더보기] → 👥 직원  (직원 추가·수정·삭제, 직급, 활동 기록)
5. 관리자 설정: [더보기] → ⚙️ 관리자 설정 (관리자 폰에만 보임)
   - 기록 관리(날짜별 수정·삭제, 기간 정리), 재고 맞추기, 품목, 디자인, 바로가기 링크
6. 매일 자동 백업: egg/egg_data/backup/ (최근 14일) · 관리자 설정에서 💾 백업 받기도 가능
7. 관리자 비밀번호를 잊으면: egg/egg_data/db.php 를 지우면 처음 상태 (모든 기록·직원도 지워짐 → 먼저 backup 폴더 보관)

[파일 목록]
egg-stock.html 재고(첫 화면) · egg-out.html 출고 · egg-in.html 입고 · egg-check.html 검수
car.html 차량 · partner.html 입고농장 · farm.html 산란 예측 · staff.html 직원 현황 · admin.html 관리자 설정
index.html 첫 문 · egg-ui.js 공통 기능 · egg_api.php 서버 · fonts/ 글꼴
