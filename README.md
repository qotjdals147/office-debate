# 직장인 눈치 논쟁 (office-debate)

앱팩(AppPack) 스낵 시리즈 — 회식·술자리, 축의금·경조사, 연차·칼퇴, 점심·카페·단톡방에서
실제로 판이 갈리는 상황 60개를 양쪽 입장과 꼬리 질문으로 넘겨 보는 모바일 퍼스트 웹앱입니다.

- 배포: https://office-debate.pages.dev (Cloudflare Pages, 앱팩 공용 계정)
- 포탈: https://apppack.pages.dev
- 시리즈: https://mbti-debate.pages.dev · https://love-debate.pages.dev

## 기능
- Fisher-Yates 셔플 큐 + `localStorage`(`ap_office_debate_v1`) 방문 기록 → 한 바퀴(전체 60개) 완주 전 같은 질문이 다시 나오지 않음
- 이전 / 다음 이동, 스와이프, 키보드(←/→)
- 진행률 표시와 진행 바
- 카테고리 필터(전체 / 회식·술자리 / 축의금·경조사 / 연차·칼퇴 / 점심·카페·단톡방) — 카테고리별 진행률·중복 기록 분리
- 한 바퀴 완주 시 "한 바퀴 완주! 새로 섞기"
- 질문별 양쪽 투표(로컬 카운트), 질문 공유(딥링크 `?q=DINNER-01`)

## 구조
```
index.html        화면 + SEO 메타 + JSON-LD + 애드센스 슬롯
styles.css        스타일(라이트/다크 자동, 틸+앰버)
app.js            카드 엔진(셔플·중복방지·이동·투표·공유)
data.js           생성 파일 — tools/content.py 원본에서 build.py가 생성
privacy/ terms/   개인정보처리방침 / 이용약관
tools/content.py  콘텐츠 원본(상황·양측 입장·꼬리 질문)
tools/build.py    data.js 생성 + index.html의 주제 목록/개수 갱신
robots.txt sitemap.xml ads.txt
```

## 수정 방법
```bash
python3 tools/build.py     # 콘텐츠 수정 후 실행 → data.js, 주제 목록 갱신
```
정적 사이트라 빌드 서버가 필요 없습니다. 수정 후 커밋·푸시하고 Cloudflare Pages에 배포하면
저장소와 배포본이 같아집니다.

## 수익화·검색
- Google AdSense 게시자 ID `ca-pub-4000901278017603` (앱팩 공용)
- `ads.txt`, `robots.txt`, `sitemap.xml`, Open Graph, canonical, JSON-LD(WebApplication·BreadcrumbList·FAQPage)

## 콘텐츠 기준
카테고리마다 15개씩 60개. 답이 뻔한 질문 대신, 실제로 회사·모임에서 의견이 갈리는 지점만 골랐습니다.
각 항목은 (카테고리, 상황, A 라벨, A 입장, B 라벨, B 입장, 꼬리 질문)으로 `tools/content.py`에 있습니다.
특정 회사·사람을 겨냥하지 않습니다.
