# 인내의 숲 — 설정 가이드

이름만 입력해서 들어가는 실시간 스케줄 게임입니다.
나무는 두 그루예요.
- 인내의 숲 나무(25칸): 청소·정리 항목의 일정 칸을 모두 체크하면 스티커 1개
- 마사지 섬김 나무(15칸): 마사지 섬김을 한 번 체크하면 스티커 1개
스티커는 완료한 순서대로 1번 칸부터 채워지고, 다 채우면 꼭대기에 별이 뜨고 다음 나무로 이어집니다.
로그인하면 모두의 나무가 보이는 갤러리가 먼저 나오고, 이름을 누르면 그 사람의 나무와 스케줄을 볼 수 있어요(다른 사람 것은 보기 전용).
주차는 7월 27일부터 자동으로 만들어집니다(시작은 app.js의 START_DATE).

## 자동 규칙 (크로스체크)

- **스케줄 먼저**: 날짜·시간을 먼저 적어야 체크 버튼이 눌려요.
- **시간이 지나야 완료**: 적어둔 시간이 지나야 체크할 수 있어요.
- **일정 마감**: 전 주 토요일 낮 12시가 지나면 그 주 일정은 새로 적기·지우기·바꾸기 모두 안 돼요(app.js의 LOCK_HOUR). 이 규칙은 12/7에 시작하는 주부터 적용되고(LOCK_FROM), 그 전 주들은 마감 없이 적을 수 있어요. 마감까지 시간을 안 적은 칸은 체크할 수 없어요.
- **완료 후 수정 금지**: 체크하면 그 칸의 시간은 바꾸거나 지울 수 없어요. 체크는 언제든 다시 눌러 취소할 수 있어요.
- **기록**: 일정을 등록한 시각과 체크한 시각이 "기록" 칸에 자동으로 남아요. 다른 사람 페이지에서도 보여요.

## 비밀번호

- 처음 들어오는 사람은 이름을 입력한 뒤 숫자 4자리 비밀번호를 정해요. 다음부터는 이름 + 비밀번호로 들어와요.
- 한 번 들어온 기기에서는 "나가기"를 누르기 전까지 자동으로 들어가져요. 비밀번호는 "비밀번호 변경" 버튼으로 바꿀 수 있어요.
- **관리자**: 이름에 `관리자`를 입력하면 관리자로 들어가요(처음 한 번 관리자 비밀번호를 정함). "비밀번호 관리" 화면에서 각 사람 비밀번호를 정하거나 초기화할 수 있어요. 관리자는 모두의 나무와 스케줄을 볼 수 있지만 수정은 못 해요.
- **배포 직후 꼭**: 다른 사람이 먼저 관리자 비밀번호를 정하지 못하게, 올리자마자 관리자로 한 번 들어가 비밀번호를 정해 두세요.
- **관리자 비밀번호를 잊었을 때**: Firebase 콘솔 → Realtime Database → forest → pins → 관리자 항목을 삭제하면 다시 정할 수 있어요.
- Firebase에는 비밀번호 자체가 아니라 암호화한 값만 저장돼요.

## 파일 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 화면 구조 (스타트 화면, 게임 화면) |
| `style.css` | 디자인 (라이트/다크 모드 자동) |
| `app.js` | 로직 + Firebase 연동. 맨 위 `FIREBASE_CONFIG`만 채우면 됨 |
| `trees/` | 사람별 나무 그림 6장 + 스티커 모양(bear-mask.png). 흰 곰돌이 자리에 같은 모양의 색깔 스티커가 붙어요 |
| `database.rules.json` | Realtime Database 보안 규칙 |

설정값을 비워 두면 **데모 모드**로 동작합니다(그 기기 브라우저에만 저장, 같은 브라우저의 탭끼리는 실시간 반영).

## 1. Firebase 프로젝트 만들기 (5분)

1. https://console.firebase.google.com 접속 → **프로젝트 추가** → 이름 예: `forest-of-patience`
2. 왼쪽 메뉴 **빌드 → Realtime Database** → **데이터베이스 만들기**
   - 위치: **싱가포르(asia-southeast1)** 추천 (한국에서 가장 빠름)
   - 보안 규칙: **잠금 모드**로 시작 (아래 3번에서 바꿉니다)
3. 프로젝트 개요 옆 톱니바퀴 → **프로젝트 설정** → 아래쪽 **내 앱 → 웹(</>)** 클릭 → 앱 등록
4. 화면에 나오는 `firebaseConfig = { ... }` 값을 복사

## 2. app.js에 붙여넣기

`app.js` 맨 위를 이렇게 채웁니다.

```js
const FIREBASE_CONFIG = {
  apiKey: "AIza....",
  authDomain: "forest-of-patience.firebaseapp.com",
  databaseURL: "https://forest-of-patience-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "forest-of-patience",
  storageBucket: "forest-of-patience.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

`databaseURL`이 config에 없으면 Realtime Database 화면 상단의 주소(https://…firebasedatabase.app)를 그대로 넣어주세요.

## 3. 보안 규칙 넣기

Realtime Database → **규칙** 탭에 `database.rules.json` 내용을 붙여넣고 **게시**.

```json
{ "rules": { "forest": { ".read": true, ".write": true } } }
```

> 이름만으로 로그인하는 방식이라 비밀번호가 없습니다. 주소를 아는 사람은 누구나 체크할 수 있으니, 링크는 참여자끼리만 공유하세요. 나중에 더 막고 싶으면 Firebase 익명 인증을 붙이는 방법이 있습니다.

처음 접속하는 사람이 있으면 노션 '인내의숲 11월' 1주차 내용(일정·체크)이 자동으로 들어가고, 2~5주차는 담당자만 채워진 빈 표로 시작합니다.

## 4. 인터넷에 올리기 (택1)

**A. Firebase Hosting** (같은 프로젝트에서 바로)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting     # public 폴더: . (현재 폴더), SPA: No
firebase deploy
```
→ `https://프로젝트명.web.app` 주소가 생깁니다.

**B. Netlify Drop** (가장 쉬움)
https://app.netlify.com/drop 에 이 폴더를 통째로 끌어다 놓기.

**C. 내 컴퓨터에서 테스트**
`index.html`을 더블클릭해서 열어도 동작합니다.

## 바꾸고 싶을 때

- **항목(청소 목록)**: `app.js`의 `TASKS` 배열 수정. `g`는 색깔 그룹(red/orange/yellow/green/blue/purple).
- **참여자 이름·순서**: `app.js`의 `PEOPLE` 배열 (1주차 빨강→보라 담당 순서). 매주 명단이 한 칸씩 위로 올라가며 자동 로테이션.
- **시작 날짜·나무 칸 수**: `app.js`의 `START_DATE`, `TREE_SIZE`, `MASSAGE_TREE_SIZE`.
- **처음부터 다시**: Firebase 콘솔에서 `forest` 노드를 삭제하면 다음 접속 때 초기 데이터로 다시 채워집니다.

## 데이터 구조

```
forest/
  meta/                       초기화 여부
  players/{이름}              접속한 사람 기록
  weeks/w1/rows/{항목}/s1     { dt: "2026-10-26T13:40", done: true, by: "체크한 사람" }
```

## 지난 기록 가져오기

`app.js`의 `IMPORTS`에 디스코드 완료글 대조 결과 중 **✅ 확인된 완료**만 들어 있어요(10/16~11/13, 10건).
새 파일을 올린 뒤 처음 사이트를 여는 사람의 브라우저에서 한 번만 Firebase에 반영되고, `meta/imports`에 기록돼요.
일정 시간은 노션에 시간이 있으면 그 시간, 없으면 완료글 게시 시각으로 적었어요. 기록 칸에 완료글 정보가 메모로 보여요.
△(일정 확인 필요)·❌(당일 마감 지남)는 넣지 않았어요. 확인되면 `IMPORTS`에 새 묶음(id를 다르게)으로 추가하면 돼요.
