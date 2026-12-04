# 계란 입출고 관리 (haramsky.com/egg)

- 앱 코드: `egg/` 폴더 = 서버 `www/egg` 와 같은 구조 (PHP + HTML, 서버에는 WinSCP로 올림)
- `index.html.html` = 거래처 통합 관리 단독 화면
- 사용자는 비개발자: 짧고 쉽게 설명하기

## 꼭 지킬 것
- 서버 기록 폴더(egg_data, car_data, manage_data, notice_data)는 절대 지우거나 덮어쓰지 않기
- `car_api.php` 는 비밀번호가 있어 저장소에 없음 → 서버 것 그대로 사용
- 고칠 때마다 egg-ui.js 등 화면 왼쪽 아래 버전 글씨(예: v1202-공지·기준가) 올리기
- 최종본은 항상 main 브랜치
- main 의 egg/ 가 바뀌면 GitHub Actions(.github/workflows/deploy.yml)가 FTP로 서버 www/egg 에 자동 업로드
  → 사용자가 "좋아/올려" 한 뒤에만 main 에 합치기 (합치는 순간 실제 사이트가 바뀜)

## 미리보기
`cd egg && php -S 127.0.0.1:8099` → Playwright로 화면 확인
