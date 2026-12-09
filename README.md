# njone-games

https://games.joneconsulting.co.kr — (주)엔제이원컴퍼니 게임 허브.
게임 소개, 고객 지원, 게임별 개인정보처리방침·이용약관을 한국어·영어·일본어로 제공한다.
회사 홈페이지는 https://www.joneconsulting.co.kr (저장소 `joneconsulting/njone-site`).

## 구조

```
site.json                 사이트 공통: 언어, 문의 메일, 언어별 문구
games/<id>.json           게임 1개 = 파일 1개 (id = 파일 이름 = URL 경로)
content/<id>/<doc>.<lang>.html
                          개인정보처리방침(privacy)·이용약관(terms) 본문 HTML 조각 (선택)
static/                   그대로 복사: assets/style.css, CNAME, .nojekyll
scripts/lib.mjs           페이지 생성 순수 함수 · scripts/lib.test.mjs 테스트
scripts/build.mjs         검증 → dist/ 생성
```

생성되는 주소 (기본 언어 ko는 루트, 나머지는 `/en/`, `/ja/`):

| 경로             | 내용                                                 |
| ---------------- | ---------------------------------------------------- |
| `/`              | 게임 목록                                            |
| `/<id>/`         | 게임 소개 · 출시 정보 · 고객 지원                    |
| `/<id>/privacy/` | 개인정보처리방침 (본문이 없으면 "출시 전 게시" 안내) |
| `/<id>/terms/`   | 이용약관                                             |

## 새 게임 추가

1. `games/pixel-ace.json`을 복사해 `games/<새-id>.json`으로 저장하고 `id`, `name`, `order`, 문구를 바꾼다.
   `site.json`의 모든 언어(ko, en, ja) 문구가 있어야 빌드된다.
2. 방침·약관 원문이 준비되면 `content/<새-id>/privacy.ko.html` 등에 넣는다. 제목(h1)은 자동으로 붙으니 본문만 쓴다.
3. 스토어에 올라가면 `stores.appStore`, `stores.googlePlay`에 https URL을 넣는다.

## 명령

```
npm test          데이터 검증 + 생성 결과 테스트 (node:test)
npm run build     dist/ 생성
npm run preview   빌드 후 http://localhost:8080 에서 확인
npm run lint      Prettier 검사 · npm run format 정리
```

## 배포

- `main`에 push하면 GitHub Actions(`.github/workflows/deploy.yml`)가 테스트 → 빌드 → GitHub Pages 배포. PR에서는 테스트·빌드만 한다.
- Pages 설정: Source = GitHub Actions, Custom domain = `games.joneconsulting.co.kr`, Enforce HTTPS.

## DNS (카페24)

| 호스트  | 타입  | 값                         |
| ------- | ----- | -------------------------- |
| `games` | CNAME | `joneconsulting.github.io` |

GitHub 도메인 인증(`_github-pages-challenge-joneconsulting` TXT)은 `joneconsulting.co.kr` 전체에 적용되어 있어 추가 작업이 없다.
나머지 기록(메일 MX, www 등)은 `njone-site` README 참고.
