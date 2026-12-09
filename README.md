# T-Gather (티게더)

> 대중교통이 드문 지역에서 택시 동승 파티원을 모집하고, 지역 정보를 나누는 웹 서비스

지역문제해결 미니캡스톤 3조 "승현과 함께하조"의 프로젝트이다.

## 배포 주소
http://github.com/noknoksu/T-gather/releases/tag/v1.0.0

## 해결하려는 문제

- 여행객이 많아도 대중교통이 드문 지역이 있다.
- 청주시는 평균 배차 간격이 35~85분이고, 운행 대수도 1~7대에 그친다. (국토교통부 교통카드 빅데이터)
- 외곽 관광지 왕복 택시비는 약 42,000원이다. 1인 여행이면 부담이 크다.
- 대상 사용자는 택시 이동 비용이 부담되는 1~2인 여행객이다.

## 주요 기능

| 기능 | 설명 | 관련 화면 |
|---|---|---|
| 회원가입·로그인 | 카카오 로그인과 본인인증(가입 시 1회) | `login.html`, `signup.html` |
| 모집 글 | 택시 동승, 식당, 관광지 목적별 글 작성·조회·검색 | `home.html`, `write.html`, `detail.html` |
| 채팅 | 게시글에서 채팅방을 만들고 실시간으로 메시지를 주고받음 | `chat.html`, `chat-list.html` |
| 정산 | 채팅방 안에서 동승 비용을 나눔 | `chat.html` (`settle.js`) |
| 지도 | 관광지를 지도에 표시하고 경로를 설정 | `map.html` |
| 신고·제재 안내 | 신고 접수, 출발 직전 취소 제재 가이드 팝업 | `report.html`, `guideline.js` |
| 마이페이지 | 내 정보 확인, 회원 탈퇴 | `mypage.html`, `withdraw.js` |

- 미성년자는 일부 기능을 제한하며, 게시글에 나이대를 표시한다.
- 이번 학기 개발 범위에서 제외한 기능: 외국어 지원, 택시 호출 연동.
- 위 기능의 현재 구현 상태: [확인 필요] (중간 발표 기준 필수 기능은 대부분 미완성)

## 기술 스택

- 화면: HTML, CSS, JavaScript (별도 프레임워크 없음)
- 데이터 저장: Supabase (PostgreSQL 기반 백엔드 서비스)
- 실시간 기능: Supabase Realtime (채팅, 동승 신청 상태 반영)
- 서버 함수: Supabase Edge Function `api-proxy` (서버에서 실행되는 중계 함수)
- 외부 API: 카카오맵, 카카오 로그인, TourAPI (관광지 위치 데이터)
- 보안: 비밀번호는 `bcryptjs`로 해시 처리, 그 외 개인정보는 AES 암호화 계획
- 웹앱 전환: Capacitor 사용
- 배포: GitHub

## 실행 방법

1. 저장소의 apk파일을 다운받는다: `https://github.com/noknoksu/T-gather/releases/tag/v1.0.0`
2. apk파일을 설치한다: `T-gather.apk`
3. app파일을 실행한다: `T-Gather.app`


## 폴더 구조

```
T-gather/
├── index.html            시작 페이지
├── Connect_DB.js         Supabase 연결 설정
├── package.json          의존성 정보 (bcryptjs)
├── css/                  화면별 스타일
│   ├── common.css        공통 스타일
│   └── responsive.css    반응형 스타일
├── html/                 화면별 페이지
│   ├── splash.html       시작 화면
│   ├── login.html        로그인 (UI-01)
│   ├── signup.html       회원가입
│   ├── home.html         메인 (UI-02)
│   ├── detail.html       게시글 상세 (UI-03)
│   ├── chat.html         채팅 (UI-04)
│   ├── chat-list.html    채팅 목록
│   ├── map.html          지도 (UI-05)
│   ├── write.html        모집 글 작성
│   ├── report.html       신고
│   ├── mypage.html       마이페이지
│   └── cbhome.html       [확인 필요]
├── script/               화면별 동작과 Supabase 연동
│   ├── common.js         공통 함수
│   ├── auth.js           인증 처리
│   ├── api-proxy.js      Edge Function 호출
│   ├── chat-supabase.js  채팅 데이터 연동
│   ├── settle.js         정산
│   ├── config.example.js 설정 파일 예시
│   └── config.js         실제 설정 (Git 제외)
├── image/                로고 이미지
└── supabase/functions/api-proxy/   Edge Function 소스
```

화면 파일마다 같은 이름의 `css/`, `script/` 파일이 짝을 이룬다. 예를 들어 `html/detail.html`은 `css/detail.css`, `script/detail.js`를 쓴다.

## 데이터 구조

핵심 테이블은 다음과 같다. 상세 정의는 테이블 정의서를 따른다. [확인 필요: 문서 링크]

| 테이블 | 용도 |
|---|---|
| USER | 회원 정보 |
| POSTS | 모집 글 |
| POST_REQUESTS | 동승 참여 요청 |
| CHAT_ROOMS, CHAT_ROOM_MEMBERS | 채팅방과 참여자 |
| MESSAGES | 채팅 메시지 |
| SETTLEMENTS | 정산 정보 |
| REPORTS | 신고 내역 |


## 팀원과 역할

| 이름 | 역할 | 담당 기능 |
|---|---|---|
| 이승현 | PM | 백로그 관리, 기획서 작성, 신고 기능 |
| 김경서 | DEV | 시스템 아키텍처, 채팅방 개설·채팅 기능 |
| 한지우 | PLAN & DEV | 테이블 정의서, 지도·공공데이터 연동, 이동 경로 |
| 양예은 | DESIGN | UI-01~05 와이어프레임, 제재 가이드 팝업 |
| 김연준 | DOC | 발표 스크립트, 게시물 업로드 기능 |
