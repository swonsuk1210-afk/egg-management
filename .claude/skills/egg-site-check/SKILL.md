---
name: egg-site-check
description: 계란 입출고 관리 사이트(haramsky.com/egg/)를 점검한다. 사용자가 "사이트 점검", "오류 찾아줘", "잘못된 곳 봐줘", "올리기 전에 확인" 등을 말하면 사용한다.
---

# 계란 사이트 점검 스킬

사용자는 초보자다. 결과는 한국어로, 아주 쉽게, "잘못된 부분만" 알려준다.
고치는 것은 사용자가 "고쳐줘"라고 할 때만 한다.

## 사이트 구조
- 주소: http://haramsky.com/egg/ (WinSCP로 호스팅 www/egg 폴더에 올림)
- 페이지: index.html(egg-stock.html로 이동), egg-stock.html(재고 대시보드, ?mode=tv 전광판),
  egg-in.html(입고), egg-out.html(출고), egg-check.html(출고 검수),
  partner.html(입고농장), farm.html(산란 예측), car.html(차량 카드)
- 서버: egg_api.php, car_api.php (PHP). 데이터: egg_data/, car_data/ (외부 접근 차단돼야 함)
- 휴대폰 브라우저 저장 키(egg_token, egg_role 등)는 바꾸지 않는다.

## 점검 순서
1. 각 페이지를 휴대폰 크기 브라우저(Playwright, 'Galaxy S9+')로 열어
   콘솔 오류, 실패한 요청, 가로 넘침(scrollWidth > innerWidth)을 확인한다.
2. 각 페이지의 <script>를 문법 검사한다.
3. 보안: egg_data/, egg_data/backup/, egg_data/db.php 가 403(차단)인지,
   https:// 로 열리는지, 처음 비밀번호(회사 코드 1234 / 관리자 0000) 변경 안내를 했는지.
   로그인 시도는 하지 않는다.
4. 결과는 🔴 위험 / 🟠 주의 / 🟡 작은 버그 세 단계로, 각각 "무슨 문제 → 쉬운 비유 → 해결 방법" 순서로 쓴다.

## 지난 점검(2026-11-28)에서 나온 숙제
- https 미적용: 지금 주소는 테스트용. 곧 카페24에서 도메인을 사서 SSL 설치 예정 → 그때 다시 점검 (지금은 지적하지 않기)
- 처음 비밀번호 변경 여부 확인
- (해결 2026-11-29) partner.html 682줄 네비 버튼 3칸 정렬 깨짐
- 서버 파일 기본 점검 완료: 비밀번호 암호화 저장, 10번 틀리면 잠금, 기록 파일 접근 차단 — 양호
- 코드 원본은 저장소 egg/ 폴더에 있음 (car_api.php 비밀번호는 비워 둠)
