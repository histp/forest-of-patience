/* =========================================================
   인내의 숲 — Firebase 실시간 스케줄 + 나만의 나무 스티커판
   ---------------------------------------------------------
   Realtime Database 주소(databaseURL)만 있으면 실시간 연동됩니다.
   databaseURL을 비우면 "데모 모드"로 동작합니다(이 기기 브라우저에만 저장).
   ========================================================= */
const FIREBASE_CONFIG = {
  databaseURL: "https://forest-of-patience-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "forest-of-patience"
};
const FIREBASE_VERSION = "10.12.2";
const ROOT = "forest";               // 데이터베이스 최상위 경로
const LS_DATA = "forest.demo.v2";    // 데모 모드 저장 키
const LS_ME = "forest.me";

/* ---------- 참여자 & 로테이션 (노션 '인내의숲 11월' 규칙) ----------
   PEOPLE 순서 = 1주차 담당 순서 (빨강·주황·노랑·초록·파랑·보라)
   매주 명단이 한 칸씩 위로 올라가고, 맨 위 사람은 맨 아래(보라)로 갑니다.
   예) 2주차: 정기주 빨강, 이지민 주황, 안서우 노랑, 정기언 초록, 이지윤 파랑, 안지우 보라
   → 한 사람 기준으로는 빨강 → 보라 → 파랑 → 초록 → 노랑 → 주황 순서로 돌아요.  */
const PEOPLE = ["안지우", "정기주", "이지민", "안서우", "정기언", "이지윤"];

/* ---------- 항목 (노션 '인내의숲 11월') ---------- */
const GROUPS = [
  { id: "red",    color: "#E5534B" },
  { id: "orange", color: "#F08A24" },
  { id: "yellow", color: "#E3AE00" },
  { id: "green",  color: "#3FA34D" },
  { id: "blue",   color: "#3B82D6" },
  { id: "purple", color: "#8E5BD6" }
];

// once: true → 일주일에 한 번만 체크 (마사지 섬김)
const TASKS = [
  { id: "t01", g: "red",    name: "엘리베이터 청소" },
  { id: "t02", g: "red",    name: "101호 화장실 청소" },
  { id: "t03", g: "red",    name: "101호 분리수거 (버리기)" },
  { id: "t04", g: "red",    name: "마사지 섬김 (아영쌤)", once: true },
  { id: "t05", g: "orange", name: "풀뽑기/눈치우기" },
  { id: "t06", g: "orange", name: "재활용 분리수거" },
  { id: "t07", g: "orange", name: "마사지 섬김 (실장님)", once: true },
  { id: "t08", g: "yellow", name: "주차장 청소" },
  { id: "t09", g: "yellow", name: "계단 청소" },
  { id: "t10", g: "yellow", name: "홈트 준비 및 뒷정리" },
  { id: "t11", g: "yellow", name: "마사지 섬김 (디렉터님)", once: true },
  { id: "t12", g: "green",  name: "106호 분리수거" },
  { id: "t13", g: "green",  name: "101호 신발장 책가방 로봇청소기" },
  { id: "t14", g: "green",  name: "104호 1층 청소기" },
  { id: "t15", g: "green",  name: "마사지 섬김 (코치님)", once: true },
  { id: "t16", g: "blue",   name: "106호 화장실 청소" },
  { id: "t17", g: "blue",   name: "104호 분리수거" },
  { id: "t18", g: "blue",   name: "마사지 섬김 (온유쌤)", once: true },
  { id: "t19", g: "purple", name: "101호 분리수거 (닦기)" },
  { id: "t20", g: "purple", name: "104호 화장실 청소" },
  { id: "t21", g: "purple", name: "재활용 분리수거 (닦기)" },
  { id: "t22", g: "purple", name: "마사지 섬김 (제인집사님)", once: true }
];

/* ---------- 주차 ----------
   인내의 숲 시작: 2026-07-27(월요일). 이후 주차는 날짜로 자동 생성돼요.
   n = 노션 기준 주차 번호(로테이션 기준, 데이터 저장 키). 11월 4주차(11/16)가 n=4,
   그보다 앞선 주는 같은 규칙을 거꾸로 이어서 n=-12(7/27)부터 시작해요.
   그 달 1일이 들어 있는 주가 1주차 (= 그 주 일요일이 속한 달).               */
const START_DATE = "2026-07-27";
const START_N = -12;                 // 7/27 → 11/16까지 16주 앞
const WEEKS_AHEAD = 16 + 52;         // 7/27부터 11월 4주차 이후 1년치까지

/* ---------- 나무 크기 ---------- */
const TREE_SIZE = 25;                // 인내의 숲 나무 (청소·정리 항목)
const MASSAGE_TREE_SIZE = 15;        // 마사지 섬김 나무 (일주일에 1개)

function buildWeeks() {
  const out = [];
  const base = new Date(START_DATE + "T00:00:00");
  const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
  for (let i = 0; i < WEEKS_AHEAD; i++) {
    const s = new Date(base); s.setDate(base.getDate() + i * 7);
    const e = new Date(s); e.setDate(s.getDate() + 6);
    out.push({
      n: START_N + i,
      m: `${e.getMonth() + 1}월`,
      k: Math.ceil(e.getDate() / 7),
      range: `${md(s)} – ${md(e)}`,
      start: s,
      end: e
    });
  }
  return out;
}
const WEEKS = buildWeeks();

const DATA_VERSION = 3;
function buildSeed() {
  return { meta: { seededAt: Date.now(), version: DATA_VERSION } };
}

// 저장된 일정 시간(dt)을 모두 지우는 경로 목록 (체크는 그대로) — 한 번만 실행
function clearTimePaths(weeks) {
  const up = {};
  Object.entries(weeks || {}).forEach(([wk, wd]) =>
    Object.entries((wd && wd.rows) || {}).forEach(([tid, row]) =>
      Object.entries(row || {}).forEach(([sk, slot]) => {
        if (slot && slot.dt) up[`weeks/${wk}/rows/${tid}/${sk}/dt`] = null;
      })));
  return up;
}

/* =========================================================
   저장소: Firebase Realtime Database / 데모(localStorage)
   ========================================================= */
const Store = (() => {
  let mode = "demo", db = null, local = null, lastError = "";
  const subs = [], connSubs = [];
  const emit = d => subs.forEach(fn => fn(d || {}));
  const emitConn = c => connSubs.forEach(fn => fn(c));

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src));
      document.head.appendChild(s);
    });
  }
  function readLocal() { try { return JSON.parse(localStorage.getItem(LS_DATA)) || null; } catch (e) { return null; } }
  function writeLocal() { try { localStorage.setItem(LS_DATA, JSON.stringify(local)); } catch (e) {} }
  function setIn(obj, parts, val) {
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof o[parts[i]] !== "object" || o[parts[i]] === null) o[parts[i]] = {};
      o = o[parts[i]];
    }
    const k = parts[parts.length - 1];
    if (val === null || val === undefined) delete o[k]; else o[k] = val;
  }

  async function init() {
    if (FIREBASE_CONFIG.databaseURL) {
      try {
        const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
        await loadScript(base + "firebase-app-compat.js");
        await loadScript(base + "firebase-database-compat.js");
        firebase.initializeApp(FIREBASE_CONFIG);
        db = firebase.database();
        mode = "firebase";
        const ref = db.ref(ROOT);
        // 처음 한 번만 노션 데이터로 채우기 (동시에 여러 명이 열어도 한 번만)
        await ref.transaction(cur => (cur && cur.meta) ? undefined : Object.assign({}, cur || {}, buildSeed()));
        // 한 번만: 예전에 들어간 일정 시간을 모두 비우기
        const mig = await ref.child("meta/version").transaction(v => (v || 0) < DATA_VERSION ? DATA_VERSION : undefined);
        if (mig.committed) {
          const wsnap = await ref.child("weeks").get();
          const up = clearTimePaths(wsnap.val());
          if (Object.keys(up).length) await ref.update(up);
        }
        ref.on("value", snap => emit(snap.val()));
        db.ref(".info/connected").on("value", s => emitConn(!!s.val()));
        return mode;
      } catch (e) {
        console.error("Firebase 연결 실패 → 데모 모드로 전환", e);
        lastError = /permission/i.test(String(e && (e.code || e.message)))
          ? "권한 거부 — Realtime Database '규칙' 탭에 forest 읽기/쓰기 규칙을 게시해 주세요"
          : /load https/.test(String(e && e.message))
            ? "Firebase 라이브러리를 불러오지 못했어요 (인터넷 연결 또는 미리보기 화면 제한)"
            : String((e && (e.code || e.message)) || e);
      }
    }
    mode = "demo";
    local = readLocal();
    if (!local || !local.meta) { local = buildSeed(); writeLocal(); }
    if ((local.meta.version || 0) < DATA_VERSION) {
      Object.keys(clearTimePaths(local.weeks)).forEach(p => setIn(local, p.split("/"), null));
      local.meta.version = DATA_VERSION; writeLocal();
    }
    window.addEventListener("storage", e => {
      if (e.key === LS_DATA) { local = readLocal() || local; emit(local); }
    });
    setTimeout(() => { emit(local); emitConn(true); }, 0);
    return mode;
  }

  function update(paths) {
    if (mode === "firebase") return db.ref(ROOT).update(paths);
    Object.entries(paths).forEach(([p, v]) => setIn(local, p.split("/"), v));
    writeLocal(); emit(local);
    return Promise.resolve();
  }

  return {
    init, update,
    set: (p, v) => update({ [p]: v }),
    onData: fn => subs.push(fn),
    onConn: fn => connSubs.push(fn),
    get mode() { return mode; },
    get error() { return lastError; }
  };
})();

/* =========================================================
   상태 & 유틸
   ========================================================= */
let DATA = {};
let ME = "";
let WEEK = pickCurrentWeek();
let ready = false;
let prevDone = null;     // 직전 스티커 상태 (새로 붙은 스티커 감지용)
let popKeys = new Set();
let scrollTabs = true;   // 주차 탭을 선택된 주로 스크롤할지

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const keyOf = name => name.trim().replace(/[.#$\[\]\/]/g, "_");
const mod = (a, n) => ((a % n) + n) % n;
const weekOf = n => WEEKS.find(w => w.n === n);
/* =========================================================
   지난 기록 가져오기 (디스코드 완료글 × 노션 일정 대조 결과)
   - "✅ 확인된 완료"만 넣어요. △(일정 확인 필요)·❌(당일 마감 지남)는 넣지 않아요.
   - 일정 시간: 노션에 시간이 있으면 그 시간, 없으면 완료글을 올린 시각으로 적어요.
   - 체크 시각(at) = 완료글 게시 시각.
   - 사이트를 여는 첫 사람의 브라우저에서 한 번만 Firebase에 반영돼요
     (meta/imports/{id}에 기록). 이미 체크된 칸은 건드리지 않아요.
   ========================================================= */
const IMPORTS = [{
  id: "recon-20261204",
  items: [
    // [이름, 항목 id, 일정(날짜·시간), 완료글 게시 시각, 메모]
    ["안서우", "t16", "2026-10-21T14:11", "2026-10-21T14:11", "완료글 10/21 14:11"],
    ["안서우", "t08", "2026-11-02T22:57", "2026-11-02T22:57", "완료글 11/02 22:57"],
    ["안서우", "t08", "2026-11-06T12:44", "2026-11-06T12:44", "안지우가 대신 게시 (11/06 12:44)"],
    ["이지윤", "t05", "2026-10-16T13:43", "2026-10-16T13:43", "완료글 10/16 13:43"],
    ["이지윤", "t01", "2026-10-19T13:53", "2026-10-19T13:53", "완료글 10/19 13:53"],
    ["이지윤", "t19", "2026-10-26T11:10", "2026-10-26T11:19", "완료글 10/26 11:19"],
    ["이지윤", "t19", "2026-10-28T13:30", "2026-10-28T13:43", "완료글 10/28 13:43"],
    ["정기언", "t08", "2026-11-13T16:35", "2026-11-13T16:35", "완료글 11/13 16:35"]
  ]
}];

// 2차: 최종 확인된 일정·완료 목록 (12/21). 시간은 몰라서 날짜만 넣어요.
const C = "최종 확인된 완료";
IMPORTS.push({
  id: "confirmed-20261221",
  // 1차에 들어갔지만 최종 목록에는 없는 기록 → 되돌리기 [이름, 항목, 날짜, 1차 메모]
  remove: [
    ["정기언", "t08", "2026-11-09", "완료글 11/09 14:18"],
    ["정기언", "t08", "2026-11-12", "완료글 11/12 14:16"]
  ],
  items: [
    ["안지우", "t05", "2026-09-07", null, C],
    ["안지우", "t22", "2026-11-02", null, C],
    ["안서우", "t03", "2026-10-06", null, C], ["안서우", "t02", "2026-10-06", null, C],
    ["안서우", "t03", "2026-10-07", null, C], ["안서우", "t01", "2026-10-07", null, C],
    ["안서우", "t19", "2026-10-12", null, C], ["안서우", "t21", "2026-10-12", null, C], ["안서우", "t20", "2026-10-12", null, C],
    ["안서우", "t16", "2026-10-21", null, C],
    ["안서우", "t08", "2026-11-02", null, C], ["안서우", "t09", "2026-11-02", null, C], ["안서우", "t10", "2026-11-02", null, C],
    ["안서우", "t08", "2026-11-06", null, C], ["안서우", "t09", "2026-11-06", null, C],
    ["안서우", "t06", "2026-11-09", null, C], ["안서우", "t05", "2026-11-09", null, C],
    ["이지윤", "t10", "2026-10-07", null, C], ["이지윤", "t08", "2026-10-07", null, C], ["이지윤", "t09", "2026-10-07", null, C],
    ["이지윤", "t06", "2026-10-12", null, C], ["이지윤", "t05", "2026-10-12", null, C],
    ["이지윤", "t05", "2026-10-16", null, C], ["이지윤", "t06", "2026-10-16", null, C],
    ["이지윤", "t01", "2026-10-19", null, C], ["이지윤", "t02", "2026-10-19", null, C],
    ["이지윤", "t03", "2026-10-21", null, C], ["이지윤", "t02", "2026-10-21", null, C],
    ["이지윤", "t03", "2026-10-23", null, C], ["이지윤", "t02", "2026-10-23", null, C],
    ["이지윤", "t19", "2026-10-26", null, C], ["이지윤", "t20", "2026-10-26", null, C],
    ["이지윤", "t20", "2026-10-28", null, C], ["이지윤", "t19", "2026-10-28", null, C],
    ["이지윤", "t20", "2026-10-30", null, C],
    ["이지윤", "t17", "2026-11-02", null, C], ["이지윤", "t16", "2026-11-02", null, C],
    ["이지윤", "t17", "2026-11-04", null, C], ["이지윤", "t16", "2026-11-04", null, C],
    ["이지윤", "t17", "2026-11-06", null, C],
    ["이지윤", "t12", "2026-11-09", null, C], ["이지윤", "t14", "2026-11-09", null, C],
    ["이지윤", "t12", "2026-11-12", null, C], ["이지윤", "t14", "2026-11-12", null, C], ["이지윤", "t15", "2026-11-12", null, C],
    ["이지윤", "t11", "2026-11-19", null, C],
    ["이지민", "t08", "2026-10-26", null, C], ["이지민", "t09", "2026-10-26", null, C],
    ["이지민", "t22", "2026-11-19", null, C],
    ["정기언", "t17", "2026-10-26", null, C], ["정기언", "t16", "2026-10-26", null, C],
    ["정기언", "t16", "2026-10-28", null, C],
    ["정기언", "t14", "2026-11-02", null, C],
    ["정기언", "t15", "2026-11-05", null, C],
    ["정기언", "t08", "2026-11-13", null, C], ["정기언", "t09", "2026-11-13", null, C],
    ["정기언", "t05", "2026-11-20", null, C], ["정기언", "t06", "2026-11-20", null, C]
  ]
});

// 3차(12/22): 1·2차 기록을 한 번 더 적용 — 아직 반영 안 된 칸만 채워요 (이미 있는 칸은 그대로)
IMPORTS.push({
  id: "reapply-20261222",
  items: [...IMPORTS[0].items, ...IMPORTS[1].items],
  remove: IMPORTS[1].remove
});

// 4차(12/22): 개인별 섬김 종합 기록 (7/27~11/20). 항목 이름이 있으면 그 항목, 건수만 있으면 그 주 담당 항목에 채워요.
const S = "종합 기록";
IMPORTS.push({
  id: "summary-20261222",
  items: [
    ["안지우", "t05", "2026-09-07", null, S], ["안지우", "t22", "2026-11-02", null, S],
    ["안서우", "t10", "2026-08-13", null, S],
    ["안서우", "t03", "2026-10-06", null, S], ["안서우", "t02", "2026-10-06", null, S],
    ["안서우", "t03", "2026-10-07", null, S], ["안서우", "t01", "2026-10-07", null, S],
    ["안서우", "t19", "2026-10-12", null, S], ["안서우", "t20", "2026-10-12", null, S], ["안서우", "t21", "2026-10-12", null, S],
    ["안서우", "t16", "2026-10-21", null, S],
    ["안서우", "t08", "2026-11-02", null, S], ["안서우", "t09", "2026-11-02", null, S], ["안서우", "t10", "2026-11-02", null, S],
    ["안서우", "t08", "2026-11-06", null, S], ["안서우", "t09", "2026-11-06", null, S],
    ["안서우", "t06", "2026-11-09", null, S], ["안서우", "t05", "2026-11-09", null, S],
    ["이지윤", "t08", "2026-10-07", null, S], ["이지윤", "t09", "2026-10-07", null, S], ["이지윤", "t10", "2026-10-07", null, S],
    ["이지윤", "t05", "2026-10-12", null, S], ["이지윤", "t06", "2026-10-12", null, S],
    ["이지윤", "t05", "2026-10-16", null, S], ["이지윤", "t06", "2026-10-16", null, S],
    ["이지윤", "t01", "2026-10-19", null, S], ["이지윤", "t02", "2026-10-19", null, S],
    ["이지윤", "t03", "2026-10-21", null, S], ["이지윤", "t02", "2026-10-21", null, S],
    ["이지윤", "t03", "2026-10-23", null, S], ["이지윤", "t02", "2026-10-23", null, S],
    ["이지윤", "t19", "2026-10-26", null, S], ["이지윤", "t20", "2026-10-26", null, S],
    ["이지윤", "t19", "2026-10-28", null, S], ["이지윤", "t20", "2026-10-28", null, S],
    ["이지윤", "t20", "2026-10-30", null, S],
    ["이지윤", "t17", "2026-11-02", null, S], ["이지윤", "t16", "2026-11-02", null, S],
    ["이지윤", "t17", "2026-11-04", null, S], ["이지윤", "t16", "2026-11-04", null, S],
    ["이지윤", "t17", "2026-11-06", null, S],
    ["이지윤", "t12", "2026-11-09", null, S], ["이지윤", "t14", "2026-11-09", null, S],
    ["이지윤", "t12", "2026-11-12", null, S], ["이지윤", "t14", "2026-11-12", null, S],
    ["이지윤", "t15", "2026-10-01", null, S], ["이지윤", "t15", "2026-11-12", null, S], ["이지윤", "t11", "2026-11-19", null, S],
    ["이지민", "t19", "2026-10-06", null, S], ["이지민", "t21", "2026-10-06", null, S],
    ["이지민", "t19", "2026-10-07", null, S], ["이지민", "t21", "2026-10-07", null, S],
    ["이지민", "t08", "2026-10-26", null, S], ["이지민", "t09", "2026-10-26", null, S],
    ["이지민", "t21", "2026-11-20", null, S], ["이지민", "t22", "2026-11-19", null, S],
    ["정기언", "t05", "2026-10-07", null, S],
    ["정기언", "t21", "2026-10-19", null, S], ["정기언", "t20", "2026-10-19", null, S], ["정기언", "t19", "2026-10-19", null, S],
    ["정기언", "t20", "2026-10-21", null, S], ["정기언", "t19", "2026-10-23", null, S],
    ["정기언", "t17", "2026-10-26", null, S], ["정기언", "t16", "2026-10-26", null, S],
    ["정기언", "t16", "2026-10-28", null, S], ["정기언", "t14", "2026-11-02", null, S],
    ["정기언", "t08", "2026-11-09", null, S], ["정기언", "t09", "2026-11-09", null, S],
    ["정기언", "t08", "2026-11-12", null, S], ["정기언", "t09", "2026-11-12", null, S],
    ["정기언", "t08", "2026-11-13", null, S], ["정기언", "t09", "2026-11-13", null, S],
    ["정기언", "t05", "2026-11-18", null, S],
    ["정기언", "t05", "2026-11-20", null, S], ["정기언", "t06", "2026-11-20", null, S],
    ["정기언", "t15", "2026-11-05", null, S],
    ["정기주", "t03", "2026-11-05", null, S]
  ],
  // [이름, 날짜, 건수, g=일반·m=마사지, 메모]
  counts: [
    ["안지우", "2026-08-14", 3, "g", S], ["안지우", "2026-08-24", 3, "g", S], ["안지우", "2026-08-26", 3, "g", S],
    ["안지우", "2026-08-28", 3, "g", S], ["안지우", "2026-09-21", 3, "g", S], ["안지우", "2026-09-28", 2, "g", S],
    ["안지우", "2026-08-14", 1, "m", S], ["안지우", "2026-08-27", 1, "m", S], ["안지우", "2026-08-31", 1, "m", S],
    ["안서우", "2026-08-14", 2, "g", S], ["안서우", "2026-08-24", 3, "g", S], ["안서우", "2026-08-26", 3, "g", S],
    ["안서우", "2026-08-31", 2, "g", S], ["안서우", "2026-09-02", 3, "g", S], ["안서우", "2026-09-07", 2, "g", S],
    ["안서우", "2026-09-09", 2, "g", S], ["안서우", "2026-09-16", 3, "g", S], ["안서우", "2026-09-18", 3, "g", S],
    ["안서우", "2026-09-21", 3, "g", S], ["안서우", "2026-09-23", 1, "g", S], ["안서우", "2026-09-28", 2, "g", S],
    ["안서우", "2026-09-30", 2, "g", S],
    ["안서우", "2026-08-13", 1, "m", S], ["안서우", "2026-09-17", 1, "m", S],
    ["이지윤", "2026-08-14", 2, "g", S], ["이지윤", "2026-08-17", 3, "g", S], ["이지윤", "2026-08-24", 3, "g", S],
    ["이지윤", "2026-08-26", 2, "g", S], ["이지윤", "2026-08-28", 2, "g", S], ["이지윤", "2026-08-31", 2, "g", S],
    ["이지윤", "2026-09-02", 2, "g", S], ["이지윤", "2026-09-04", 2, "g", S], ["이지윤", "2026-09-07", 3, "g", S],
    ["이지윤", "2026-09-09", 3, "g", S], ["이지윤", "2026-09-11", 3, "g", S], ["이지윤", "2026-09-14", 2, "g", S],
    ["이지윤", "2026-09-16", 2, "g", S], ["이지윤", "2026-09-18", 2, "g", S], ["이지윤", "2026-09-21", 2, "g", S],
    ["이지윤", "2026-08-23", 1, "m", S], ["이지윤", "2026-08-27", 1, "m", S], ["이지윤", "2026-08-31", 1, "m", S],
    ["이지윤", "2026-09-07", 1, "m", S], ["이지윤", "2026-09-17", 1, "m", S], ["이지윤", "2026-09-21", 1, "m", S],
    ["이지민", "2026-08-14", 1, "g", S], ["이지민", "2026-08-17", 2, "g", S], ["이지민", "2026-08-18", 2, "g", S],
    ["이지민", "2026-08-19", 1, "g", S], ["이지민", "2026-08-20", 2, "g", S], ["이지민", "2026-08-21", 1, "g", S],
    ["이지민", "2026-08-24", 3, "g", S], ["이지민", "2026-08-26", 3, "g", S], ["이지민", "2026-08-28", 1, "g", S],
    ["이지민", "2026-08-31", 2, "g", S], ["이지민", "2026-09-02", 2, "g", S], ["이지민", "2026-09-03", 1, "g", S],
    ["이지민", "2026-09-07", 3, "g", S], ["이지민", "2026-09-21", 2, "g", S],
    ["이지민", "2026-08-13", 1, "m", S], ["이지민", "2026-08-18", 1, "m", S], ["이지민", "2026-09-04", 1, "m", S],
    ["이지민", "2026-09-16", 1, "m", S],
    ["정기언", "2026-09-07", 3, "g", S], ["정기언", "2026-09-09", 2, "g", S]
  ]
});

const weekOfDate = dt => {
  const d = parseDT(dt);
  const w = WEEKS.find(x => d >= x.start && d < new Date(x.end.getTime() + 86400000));
  return w ? w.n : null;
};
const kst = dt => new Date(dt + ":00+09:00").getTime();

// 가져올 기록을 Firebase 경로별 값으로 바꾸기 (이미 체크된 칸은 그대로 둠)
function buildImportUpdates(imp) {
  const up = {};
  const used = {};                                  // 이번 가져오기에서 이미 쓴 칸
  imp.items.forEach(([who, tid, dt, posted, note]) => {
    const n = weekOfDate(dt);
    const t = TASKS.find(x => x.id === tid);
    if (n == null || !t || taskOwner(n, t) !== who) { console.warn("가져오기 건너뜀", who, tid, dt); return; }
    const row = rowOf(n, tid);
    const nums = slotNums(t);
    const day = dt.slice(0, 10);
    const key = k => `${n}:${tid}:${k}`;
    const free = k => !used[key(k)];
    // 이번 묶음에서 이미 같은 날짜로 채운 칸이 있으면 그 칸을 같이 써요 (중복 방지)
    if (nums.some(k => used[key(k)] === day)) return;
    // 1) 같은 날짜로 적힌 칸 → 2) 체크만 되어 있고 시간이 없는 칸 → 3) 빈 칸
    const sn = nums.find(k => free(k) && (slotOf(row, k).dt || "").slice(0, 10) === day)
      || nums.find(k => free(k) && slotOf(row, k).done && !slotOf(row, k).dt)
      || nums.find(k => free(k) && !slotOf(row, k).done && !slotOf(row, k).dt);
    if (!sn) return;
    used[key(sn)] = day;
    const cur = slotOf(row, sn);
    const base = `weeks/w${n}/rows/${tid}/s${sn}`;
    if (!cur.dt) up[`${base}/dt`] = dt;
    if (!cur.done) up[`${base}/done`] = true;
    if (!cur.by) up[`${base}/by`] = who;
    if (!cur.at) {
      if (posted) up[`${base}/at`] = kst(posted);
      else { up[`${base}/at`] = kst(dt + "T12:00"); up[`${base}/atDateOnly`] = true; }   // 시간 모름: 날짜만
    }
    if (!cur.note) up[`${base}/note`] = note;
  });
  // 건수만 있는 기록: 그 주 로테이션 담당 항목에 그 날짜로 건수만 큼 채워요
  // (규칙은 그대로: 한 항목을 그 주에 3번 다 해야 스티커 1개)
  const skipped = [];
  (imp.counts || []).forEach(([who, day, cnt, kind, note]) => {
    const n = weekOfDate(day);
    const gi = groupIndexOf(n, who);
    if (n == null || gi < 0) { skipped.push([who, day, cnt]); return; }
    const items = tasksOfGroup(gi).filter(t => kind === "m" ? t.once : !t.once);
    let left = cnt;
    items.forEach(t => {
      if (left <= 0) return;
      const row = rowOf(n, t.id);
      const key = k => `${n}:${t.id}:${k}`;
      const nums = slotNums(t);
      // 이미 그 날짜로 들어간 칸이 있으면 그걸로 1건 친 것
      if (nums.some(k => used[key(k)] === day || (slotOf(row, k).dt || "").slice(0, 10) === day)) { left--; return; }
      const sn = nums.find(k => !used[key(k)] && !slotOf(row, k).done && !slotOf(row, k).dt);
      if (!sn) return;                                 // 이 항목은 그 주 칸이 이미 다 참
      used[key(sn)] = day;
      const base = `weeks/w${n}/rows/${t.id}/s${sn}`;
      up[`${base}/dt`] = day;
      up[`${base}/done`] = true;
      up[`${base}/by`] = who;
      up[`${base}/at`] = kst(day + "T12:00");
      up[`${base}/atDateOnly`] = true;
      up[`${base}/note`] = note;
      left--;
    });
    if (left > 0) skipped.push([who, day, left]);
  });
  if (skipped.length) console.warn("자리가 없어 못 넣은 건수", skipped);
  // 되돌리기: 1차 가져오기로 들어간 칸(메모가 같은 칸)만 비워요
  (imp.remove || []).forEach(([who, tid, day, note]) => {
    const n = weekOfDate(day);
    const t = TASKS.find(x => x.id === tid);
    if (n == null || !t) return;
    const row = rowOf(n, tid);
    slotNums(t).forEach(k => {
      const sl = slotOf(row, k);
      if (sl.note === note && (sl.dt || "").slice(0, 10) === day) up[`weeks/w${n}/rows/${tid}/s${k}`] = null;
    });
  });
  return up;
}

async function applyImports() {
  for (const imp of IMPORTS) {
    if (((DATA.meta || {}).imports || {})[imp.id]) continue;
    const up = buildImportUpdates(imp);
    up[`meta/imports/${imp.id}`] = Date.now();
    try { await Store.update(up); } catch (e) { console.error("가져오기 실패", e); }
  }
}


function pickCurrentWeek() {
  const now = new Date();
  for (let i = WEEKS.length - 1; i >= 0; i--) {
    if (now >= WEEKS[i].start) return WEEKS[i].n;
  }
  return WEEKS[0].n;   // 시작 전에는 첫 주(11월 4주차)를 보여줌
}

/* 로테이션: w주차에 그룹 gi를 맡는 사람 / 사람 p가 맡는 그룹 */
const assigneeOf = (w, gi) => PEOPLE[mod(gi + (w - 1), PEOPLE.length)];
const groupIndexOf = (w, name) => {
  const p = PEOPLE.indexOf(name);
  return p < 0 ? -1 : mod(p - (w - 1), GROUPS.length);
};
const groupIdx = gid => GROUPS.findIndex(g => g.id === gid);
const tasksOfGroup = gi => TASKS.filter(t => t.g === GROUPS[gi].id);
const tasksOf = (w, name) => { const gi = groupIndexOf(w, name); return gi < 0 ? [] : tasksOfGroup(gi); };
const taskOwner = (w, t) => assigneeOf(w, groupIdx(t.g));

const weekData = w => (DATA.weeks && DATA.weeks["w" + w]) || {};
const rowOf = (w, t) => (weekData(w).rows || {})[t] || {};
const slotOf = (row, n) => row["s" + n] || {};
const slotNums = t => t.once ? [1] : [1, 2, 3];
const slotCount = t => slotNums(t).length;
const doneCount = (w, t) => slotNums(t).filter(n => slotOf(rowOf(w, t.id), n).done).length;
const isDone = (w, t) => doneCount(w, t) === slotCount(t);
// 항목이 완료된 시각 = 마지막으로 체크한 칸의 시각
const doneAt = (w, t) => Math.max(0, ...slotNums(t).map(n => slotOf(rowOf(w, t.id), n).at || 0));

/* 나무 두 그루: 인내의 숲(청소·정리 항목) / 마사지 섬김 */
const TREES = {
  main:    { size: TREE_SIZE,         title: "인내의 숲 나무",  label: "청소·정리", match: t => !t.once },
  massage: { size: MASSAGE_TREE_SIZE, title: "마사지 섬김 나무", label: "마사지 섬김", match: t => !!t.once }
};
const treeOfTask = t => t.once ? "massage" : "main";

// 받은 스티커를 완료한 순서대로
function earnedList(name, kind) {
  const out = [];
  WEEKS.forEach(w => tasksOf(w.n, name).filter(TREES[kind].match).forEach(t => {
    if (isDone(w.n, t)) out.push({ w: w.n, t, at: doneAt(w.n, t), i: TASKS.indexOf(t) });
  }));
  out.sort((a, b) => (a.at - b.at) || (a.w - b.w) || (a.i - b.i));
  return out;
}

function stickerSet() {
  const s = new Set();
  WEEKS.forEach(w => TASKS.forEach(t => { if (isDone(w.n, t)) s.add(`${w.n}:${t.id}`); }));
  return s;
}

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
// "2026-10-06"처럼 날짜만 있으면 시간 없이 날짜만 보여줘요
const parseDT = v => new Date(v && v.length === 10 ? v + "T00:00" : v);
const fmtDay = d => `${d.getMonth() + 1}/${d.getDate()}(${DAYS[d.getDay()]})`;
function fmtDT(v) {
  if (!v) return "";
  if (v.length === 10) return fmtDay(parseDT(v));
  const d = new Date(v);
  if (isNaN(d)) return v;
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, "0");
  const ap = h < 12 ? "오전" : "오후"; h = h % 12 || 12;
  return `${d.getMonth() + 1}/${d.getDate()}(${DAYS[d.getDay()]}) ${ap} ${h}:${m}`;
}

/* =========================================================
   화면: 갤러리(모두의 나무) / 개인 페이지(나무 + 스케줄)
   ========================================================= */
let VIEW = "";            // 개인 페이지에서 보고 있는 사람 ("" = 갤러리, ADMIN_VIEW = 관리자 화면)
const ADMIN = "관리자";    // 이 이름으로 들어오면 관리자 (참여자 명단에는 없음)
const ADMIN_VIEW = "#admin";
const isAdmin = () => ME === ADMIN;
const canEdit = () => VIEW === ME;

/* =========================================================
   렌더링
   ========================================================= */
function renderTabs() {
  const cur = pickCurrentWeek();
  $("#weekTabs").innerHTML = WEEKS.map(w => {
    const ts = tasksOf(w.n, VIEW);
    const d = ts.filter(t => isDone(w.n, t)).length, all = ts.length;
    return `<button type="button" role="tab" aria-selected="${w.n === WEEK}" data-week="${w.n}" class="${w.n === cur ? "now" : ""}${d === all && all ? " full" : ""}">
      <b>${w.m} ${w.k}주차</b><small>${w.range} · ${d}/${all}</small></button>`;
  }).join("");
  if (scrollTabs) {
    const sel = $("#weekTabs [aria-selected='true']");
    if (sel) sel.scrollIntoView({ block: "nearest", inline: "center" });
    scrollTabs = false;
  }
}

/* ---------- 나무 그림 (스티커판) ----------
   둥글둥글한 사각 나무 + 곰돌이 얼굴 모양 칸.
   1번 칸은 맨 위 왼쪽, 왼쪽 → 오른쪽, 위 → 아래 순서로 채워져요.          */
const CELL = 62;          // 칸 간격
const TREE_ROWS_N = 5;    // 세로 5줄 (25칸 = 5×5, 15칸 = 3×5)

// 곰돌이 얼굴 (가운데 0,0 기준)
const BEAR = `<circle cx="-14" cy="-13" r="7.5"/><circle cx="14" cy="-13" r="7.5"/><ellipse cx="0" cy="2" rx="23" ry="18.5"/>`;
let svgUid = 0;

function treeSVG(kind, earnedOnTree, treeNo, opts = {}) {
  const T = TREES[kind];
  const cols = Math.ceil(T.size / TREE_ROWS_N);
  const rows = Math.ceil(T.size / cols);
  const gridW = cols * CELL, gridH = rows * CELL;
  const pad = 26, titleH = opts.mini ? 46 : 64, bump = 34;
  const cw = gridW + pad * 2, ch = titleH + gridH + pad;   // 수관(나뭇잎) 안쪽 크기
  const trunkH = opts.mini ? 70 : 120;
  const W = cw + bump * 2, H = ch + bump * 2 + trunkH;
  const x0 = bump, y0 = bump;                              // 수관 사각형 왼쪽 위

  // 가장자리를 따라 크기가 조금씩 다른 혹을 겹쳐서 몽글몽글한 수관 만들기
  let blobs = `<rect x="${x0 - 6}" y="${y0 - 6}" width="${cw + 12}" height="${ch + 12}" rx="46"/>`;
  const inset = 22, step = 74;
  const L = x0 + inset, R = x0 + cw - inset, Tp = y0 + inset, B = y0 + ch - inset;
  const nx = Math.max(2, Math.round((R - L) / step)), ny = Math.max(2, Math.round((B - Tp) / step));
  const rr = i => bump - (i % 2 ? 3 : 0);
  for (let i = 0; i <= nx; i++) {
    const x = L + (R - L) * i / nx;
    blobs += `<circle cx="${x.toFixed(1)}" cy="${Tp}" r="${rr(i)}"/><circle cx="${x.toFixed(1)}" cy="${B}" r="${rr(i + 1)}"/>`;
  }
  for (let j = 1; j < ny; j++) {
    const y = Tp + (B - Tp) * j / ny;
    blobs += `<circle cx="${L}" cy="${y.toFixed(1)}" r="${rr(j)}"/><circle cx="${R}" cy="${y.toFixed(1)}" r="${rr(j + 1)}"/>`;
  }

  const gx = x0 + pad + CELL / 2, gy = y0 + titleH + CELL / 2;
  let slots = "";
  for (let i = 0; i < T.size; i++) {
    const x = gx + (i % cols) * CELL, y = gy + Math.floor(i / cols) * CELL;
    const e = earnedOnTree[i];
    let body, tip;
    if (e) {
      const g = GROUPS[groupIdx(e.t.g)];
      const w = weekOf(e.w);
      body = `<g fill="${g.color}">${BEAR}</g>
        <circle cx="-14" cy="-13" r="3.5" class="bear-inner"/><circle cx="14" cy="-13" r="3.5" class="bear-inner"/>
        <circle cx="-8" cy="0" r="2.6" class="bear-eye"/><circle cx="8" cy="0" r="2.6" class="bear-eye"/>
        <ellipse cx="0" cy="9" rx="7" ry="5" class="bear-muzzle"/><ellipse cx="0" cy="7.3" rx="2.6" ry="1.8" class="bear-eye"/>`;
      tip = `${i + 1}번째 · ${w.m} ${w.k}주차 · ${e.t.name}`;
    } else {
      body = `<g class="bear-empty">${BEAR}</g>`;
      tip = `${i + 1}번째 칸`;
    }
    const key = e ? `${e.w}:${e.t.id}` : "";
    slots += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${opts.mini ? "" : `<title>${esc(tip)}</title>`}
      <g class="slot-in${!opts.mini && key && popKeys.has(key) ? " pop" : ""}">${body}</g></g>`;
  }

  const filled = earnedOnTree.length;
  const full = filled >= T.size;
  const label = treeNo > 1 ? `${T.label} · ${treeNo}번째` : T.label;
  const cx = x0 + cw / 2;
  const gid = `leaf-${kind}-${++svgUid}`;
  const text = opts.mini
    ? `<text x="${cx}" y="${y0 + 24}" text-anchor="middle" class="tree-label mini">${filled} / ${T.size}</text>`
    : `<text x="${cx}" y="${y0 + 24}" text-anchor="middle" class="tree-label">${esc(label)}</text>
       <text x="${cx}" y="${y0 + 48}" text-anchor="middle" class="tree-count">${full ? "완성! " : ""}${filled} / ${T.size}</text>`;
  return {
    W, H, full, filled,
    svg: `<defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0 - bump}" x2="0" y2="${y0 + ch + bump}">
        <stop offset="0" stop-color="#86C43A"/><stop offset="1" stop-color="#6CA92B"/></linearGradient></defs>
      <rect x="${cx - 32}" y="${y0 + ch - 10}" width="64" height="${trunkH + bump + 10}" class="trunk"/>
      <g fill="url(#${gid})">${blobs}</g>
      ${text}
      ${slots}`
  };
}

/* ---------- 사람별 나무 그림 (보내주신 이미지) ----------
   trees/ 폴더의 그림 위, 흰 곰돌이 자리에 스티커를 붙여요.
   main = 왼쪽 나무(청소·정리), massage = 오른쪽 나무(마사지 섬김)
   각 자리: [가운데 x, 가운데 y, 너비, 높이] (그림 좌표)                       */
const TREE_IMAGES = {"정기주": {"img": "trees/jeonggiju.webp", "w": 1754, "h": 1240, "main": [[444.0, 577.0, 51.0, 46.0], [513.8, 577.0, 51.5, 46.0], [583.5, 577.0, 51.0, 46.0], [653.2, 577.0, 51.5, 46.0], [723.2, 576.5, 51.5, 46.0], [444.0, 650.2, 51.0, 45.5], [513.8, 650.2, 51.5, 45.5], [583.5, 650.2, 51.0, 45.5], [653.2, 650.2, 51.5, 45.5], [723.2, 649.8, 51.5, 45.5], [444.0, 723.8, 51.0, 45.5], [513.8, 723.8, 51.5, 45.5], [583.5, 723.8, 51.0, 45.5], [653.2, 723.8, 51.5, 45.5], [723.2, 723.5, 51.5, 46.0], [444.0, 797.2, 51.0, 45.5], [513.8, 797.2, 51.5, 45.5], [583.5, 797.2, 51.0, 45.5], [653.2, 797.2, 51.5, 45.5], [723.2, 796.8, 51.5, 45.5], [444.0, 870.8, 51.0, 45.5], [513.8, 870.8, 51.5, 45.5], [583.5, 870.8, 51.0, 45.5], [653.2, 870.8, 51.5, 45.5], [723.2, 870.2, 51.5, 45.5]], "massage": [[1109.5, 569.8, 55.0, 48.5], [1184.0, 569.8, 55.0, 48.5], [1259.0, 569.8, 55.0, 48.5], [1109.5, 647.0, 55.0, 48.0], [1184.0, 647.0, 55.0, 48.0], [1259.0, 647.0, 55.0, 48.0], [1109.5, 724.5, 55.0, 48.0], [1184.0, 724.5, 55.0, 48.0], [1259.0, 724.5, 55.0, 48.0], [1109.5, 802.0, 55.0, 48.0], [1184.0, 802.0, 55.0, 48.0], [1259.0, 802.0, 55.0, 48.0], [1109.5, 879.5, 55.0, 48.0], [1184.0, 879.5, 55.0, 48.0], [1259.0, 879.5, 55.0, 48.0]]}, "안서우": {"img": "trees/anseowoo.webp", "w": 1754, "h": 1240, "main": [[442.8, 577.0, 51.5, 46.0], [512.5, 577.0, 51.0, 46.0], [582.2, 577.0, 51.5, 46.0], [652.0, 577.0, 51.0, 46.0], [722.2, 576.5, 51.5, 46.0], [442.8, 650.2, 51.5, 45.5], [512.5, 650.2, 51.0, 45.5], [582.2, 650.2, 51.5, 45.5], [652.0, 650.2, 51.0, 45.5], [722.2, 649.8, 51.5, 45.5], [442.8, 723.8, 51.5, 45.5], [512.5, 723.8, 51.0, 45.5], [582.2, 723.8, 51.5, 45.5], [652.0, 723.8, 51.0, 45.5], [722.2, 723.5, 51.5, 46.0], [442.8, 797.2, 51.5, 45.5], [512.5, 797.2, 51.0, 45.5], [582.2, 797.2, 51.5, 45.5], [652.0, 797.2, 51.0, 45.5], [722.2, 796.8, 51.5, 45.5], [442.8, 870.8, 51.5, 45.5], [512.5, 870.8, 51.0, 45.5], [582.2, 870.8, 51.5, 45.5], [652.0, 870.8, 51.0, 45.5], [722.2, 870.2, 51.5, 45.5]], "massage": [[1108.0, 569.8, 55.0, 48.5], [1183.0, 569.8, 55.0, 48.5], [1257.8, 569.8, 55.5, 48.5], [1108.0, 647.0, 55.0, 48.0], [1183.0, 647.0, 55.0, 48.0], [1257.8, 647.0, 55.5, 48.0], [1108.0, 724.5, 55.0, 48.0], [1183.0, 724.5, 55.0, 48.0], [1257.8, 724.5, 55.5, 48.0], [1108.0, 802.0, 55.0, 48.0], [1183.0, 802.0, 55.0, 48.0], [1257.8, 802.0, 55.5, 48.0], [1108.0, 879.5, 55.0, 48.0], [1183.0, 879.5, 55.0, 48.0], [1257.8, 879.5, 55.5, 48.0]]}, "안지우": {"img": "trees/anjiwoo.webp", "w": 1754, "h": 1240, "main": [[442.8, 577.0, 51.5, 46.0], [512.5, 577.0, 51.0, 46.0], [582.2, 577.0, 51.5, 46.0], [652.0, 577.0, 51.0, 46.0], [722.2, 576.5, 51.5, 46.0], [442.8, 650.2, 51.5, 45.5], [512.5, 650.2, 51.0, 45.5], [582.2, 650.2, 51.5, 45.5], [652.0, 650.2, 51.0, 45.5], [722.2, 649.8, 51.5, 45.5], [442.8, 723.8, 51.5, 45.5], [512.5, 723.8, 51.0, 45.5], [582.2, 723.8, 51.5, 45.5], [652.0, 723.8, 51.0, 45.5], [722.2, 723.5, 51.5, 46.0], [442.8, 797.2, 51.5, 45.5], [512.5, 797.2, 51.0, 45.5], [582.2, 797.2, 51.5, 45.5], [652.0, 797.2, 51.0, 45.5], [722.2, 796.8, 51.5, 45.5], [442.8, 870.8, 51.5, 45.5], [512.5, 870.8, 51.0, 45.5], [582.2, 870.8, 51.5, 45.5], [652.0, 870.8, 51.0, 45.5], [722.2, 870.2, 51.5, 45.5]], "massage": [[1108.0, 569.8, 55.0, 48.5], [1183.0, 569.8, 55.0, 48.5], [1257.8, 569.8, 55.5, 48.5], [1108.0, 647.0, 55.0, 48.0], [1183.0, 647.0, 55.0, 48.0], [1257.8, 647.0, 55.5, 48.0], [1108.0, 724.5, 55.0, 48.0], [1183.0, 724.5, 55.0, 48.0], [1257.8, 724.5, 55.5, 48.0], [1108.0, 802.0, 55.0, 48.0], [1183.0, 802.0, 55.0, 48.0], [1257.8, 802.0, 55.5, 48.0], [1108.0, 879.5, 55.0, 48.0], [1183.0, 879.5, 55.0, 48.0], [1257.8, 879.5, 55.5, 48.0]]}, "이지민": {"img": "trees/leejimin.webp", "w": 1754, "h": 1240, "main": [[442.8, 577.0, 51.5, 46.0], [512.5, 577.0, 51.0, 46.0], [582.2, 577.0, 51.5, 46.0], [652.0, 577.0, 51.0, 46.0], [722.2, 576.5, 51.5, 46.0], [442.8, 650.2, 51.5, 45.5], [512.5, 650.2, 51.0, 45.5], [582.2, 650.2, 51.5, 45.5], [652.0, 650.2, 51.0, 45.5], [722.2, 649.8, 51.5, 45.5], [442.8, 723.8, 51.5, 45.5], [512.5, 723.8, 51.0, 45.5], [582.2, 723.8, 51.5, 45.5], [652.0, 723.8, 51.0, 45.5], [722.2, 723.5, 51.5, 46.0], [442.8, 797.2, 51.5, 45.5], [512.5, 797.2, 51.0, 45.5], [582.2, 797.2, 51.5, 45.5], [652.0, 797.2, 51.0, 45.5], [722.2, 796.8, 51.5, 45.5], [442.8, 870.8, 51.5, 45.5], [512.5, 870.8, 51.0, 45.5], [582.2, 870.8, 51.5, 45.5], [652.0, 870.8, 51.0, 45.5], [722.2, 870.2, 51.5, 45.5]], "massage": [[1108.0, 569.8, 55.0, 48.5], [1183.0, 569.8, 55.0, 48.5], [1257.8, 569.8, 55.5, 48.5], [1108.0, 647.0, 55.0, 48.0], [1183.0, 647.0, 55.0, 48.0], [1257.8, 647.0, 55.5, 48.0], [1108.0, 724.5, 55.0, 48.0], [1183.0, 724.5, 55.0, 48.0], [1257.8, 724.5, 55.5, 48.0], [1108.0, 802.0, 55.0, 48.0], [1183.0, 802.0, 55.0, 48.0], [1257.8, 802.0, 55.5, 48.0], [1108.0, 879.5, 55.0, 48.0], [1183.0, 879.5, 55.0, 48.0], [1257.8, 879.5, 55.5, 48.0]]}, "이지윤": {"img": "trees/leejiyoon.webp", "w": 1754, "h": 1240, "main": [[442.8, 577.0, 51.5, 46.0], [512.5, 577.0, 51.0, 46.0], [582.2, 577.0, 51.5, 46.0], [652.0, 577.0, 51.0, 46.0], [722.2, 576.5, 51.5, 46.0], [442.8, 650.2, 51.5, 45.5], [512.5, 650.2, 51.0, 45.5], [582.2, 650.2, 51.5, 45.5], [652.0, 650.2, 51.0, 45.5], [722.2, 649.8, 51.5, 45.5], [442.8, 723.8, 51.5, 45.5], [512.5, 723.8, 51.0, 45.5], [582.2, 723.8, 51.5, 45.5], [652.0, 723.8, 51.0, 45.5], [722.2, 723.5, 51.5, 46.0], [442.8, 797.2, 51.5, 45.5], [512.5, 797.2, 51.0, 45.5], [582.2, 797.2, 51.5, 45.5], [652.0, 797.2, 51.0, 45.5], [722.2, 796.8, 51.5, 45.5], [442.8, 870.8, 51.5, 45.5], [512.5, 870.8, 51.0, 45.5], [582.2, 870.8, 51.5, 45.5], [652.0, 870.8, 51.0, 45.5], [722.2, 870.2, 51.5, 45.5]], "massage": [[1108.0, 569.8, 55.0, 48.5], [1183.0, 569.8, 55.0, 48.5], [1257.8, 569.8, 55.5, 48.5], [1108.0, 647.0, 55.0, 48.0], [1183.0, 647.0, 55.0, 48.0], [1257.8, 647.0, 55.5, 48.0], [1108.0, 724.5, 55.0, 48.0], [1183.0, 724.5, 55.0, 48.0], [1257.8, 724.5, 55.5, 48.0], [1108.0, 802.0, 55.0, 48.0], [1183.0, 802.0, 55.0, 48.0], [1257.8, 802.0, 55.5, 48.0], [1108.0, 879.5, 55.0, 48.0], [1183.0, 879.5, 55.0, 48.0], [1257.8, 879.5, 55.5, 48.0]]}, "정기언": {"img": "trees/jeonggieon.webp", "w": 1754, "h": 1240, "main": [[442.8, 577.0, 51.5, 46.0], [512.5, 577.0, 51.0, 46.0], [582.2, 577.0, 51.5, 46.0], [652.0, 577.0, 51.0, 46.0], [722.2, 576.5, 51.5, 46.0], [442.8, 650.2, 51.5, 45.5], [512.5, 650.2, 51.0, 45.5], [582.2, 650.2, 51.5, 45.5], [652.0, 650.2, 51.0, 45.5], [722.2, 649.8, 51.5, 45.5], [442.8, 723.8, 51.5, 45.5], [512.5, 723.8, 51.0, 45.5], [582.2, 723.8, 51.5, 45.5], [652.0, 723.8, 51.0, 45.5], [722.2, 723.5, 51.5, 46.0], [442.8, 797.2, 51.5, 45.5], [512.5, 797.2, 51.0, 45.5], [582.2, 797.2, 51.5, 45.5], [652.0, 797.2, 51.0, 45.5], [722.2, 796.8, 51.5, 45.5], [442.8, 870.8, 51.5, 45.5], [512.5, 870.8, 51.0, 45.5], [582.2, 870.8, 51.5, 45.5], [652.0, 870.8, 51.0, 45.5], [722.2, 870.2, 51.5, 45.5]], "massage": [[1108.0, 569.8, 55.0, 48.5], [1183.0, 569.8, 55.0, 48.5], [1257.8, 569.8, 55.5, 48.5], [1108.0, 647.0, 55.0, 48.0], [1183.0, 647.0, 55.0, 48.0], [1257.8, 647.0, 55.5, 48.0], [1108.0, 724.5, 55.0, 48.0], [1183.0, 724.5, 55.0, 48.0], [1257.8, 724.5, 55.5, 48.0], [1108.0, 802.0, 55.0, 48.0], [1183.0, 802.0, 55.0, 48.0], [1257.8, 802.0, 55.5, 48.0], [1108.0, 879.5, 55.0, 48.0], [1183.0, 879.5, 55.0, 48.0], [1257.8, 879.5, 55.5, 48.0]]}};

const sizeFor = (name, kind) => (TREE_IMAGES[name] ? TREE_IMAGES[name][kind].length : TREES[kind].size);

function treeState(name, kind) {
  const size = sizeFor(name, kind);
  const earned = earnedList(name, kind);
  // 한 그루를 다 채우면 다음 나무로
  const treeNo = earned.length === 0 ? 1 : Math.ceil(earned.length / size);
  return { size, treeNo, onTree: earned.slice((treeNo - 1) * size, treeNo * size), total: earned.length };
}

// 스티커: 스티커판의 흰 곰돌이와 똑같은 모양(trees/bear-mask.png)을 항목 색으로 채워서 덮어요
const BEAR_MASK = "trees/bear-mask.png";
function stickerAt([cx, cy, w, h], e, mini, maskId) {
  const g = GROUPS[groupIdx(e.t.g)];
  const wk = weekOf(e.w);
  const key = `${e.w}:${e.t.id}`;
  // 얼굴은 곰돌이 실루엣 비율(0~1)에 맞춰 배치
  const X = nx => ((nx - 0.5) * w).toFixed(1), Y = ny => ((ny - 0.5) * h).toFixed(1);
  const r = k => (k * w).toFixed(2);
  return `<g transform="translate(${cx} ${cy})">${mini ? "" : `<title>${esc(`${wk.m} ${wk.k}주차 · ${e.t.name}`)}</title>`}
    <g class="slot-in${!mini && popKeys.has(key) ? " pop" : ""}">
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${g.color}" mask="url(#${maskId})"/>
      <circle cx="${X(0.2)}" cy="${Y(0.11)}" r="${r(0.05)}" class="cub-ear"/>
      <circle cx="${X(0.82)}" cy="${Y(0.11)}" r="${r(0.05)}" class="cub-ear"/>
      <ellipse cx="${X(0.33)}" cy="${Y(0.34)}" rx="${r(0.09)}" ry="${r(0.05)}" class="cub-shine" transform="rotate(-20 ${X(0.33)} ${Y(0.34)})"/>
      <ellipse cx="${X(0.24)}" cy="${Y(0.68)}" rx="${r(0.065)}" ry="${r(0.04)}" class="cub-blush"/>
      <ellipse cx="${X(0.76)}" cy="${Y(0.68)}" rx="${r(0.065)}" ry="${r(0.04)}" class="cub-blush"/>
      <ellipse cx="${X(0.5)}" cy="${Y(0.71)}" rx="${r(0.13)}" ry="${r(0.095)}" class="cub-muzzle"/>
      <circle cx="${X(0.36)}" cy="${Y(0.56)}" r="${r(0.042)}" class="cub-eye"/>
      <circle cx="${X(0.64)}" cy="${Y(0.56)}" r="${r(0.042)}" class="cub-eye"/>
      <circle cx="${X(0.372)}" cy="${Y(0.545)}" r="${r(0.014)}" class="cub-glint"/>
      <circle cx="${X(0.652)}" cy="${Y(0.545)}" r="${r(0.014)}" class="cub-glint"/>
      <ellipse cx="${X(0.5)}" cy="${Y(0.665)}" rx="${r(0.045)}" ry="${r(0.03)}" class="cub-eye"/>
      <path d="M${X(0.5)} ${Y(0.69)} q0 ${r(0.04)} ${r(-0.04)} ${r(0.045)} M${X(0.5)} ${Y(0.69)} q0 ${r(0.04)} ${r(0.04)} ${r(0.045)}" class="cub-mouth"/>
    </g></g>`;
}

// 한 사람의 그림 한 장 + 두 나무 스티커
function paintBoard(svg, name, mini) {
  const cfg = TREE_IMAGES[name];
  if (!cfg) { svg.innerHTML = ""; return; }
  svg.setAttribute("viewBox", mini ? `${cfg.w * 0.17} ${cfg.h * 0.27} ${cfg.w * 0.66} ${cfg.h * 0.73}` : `0 0 ${cfg.w} ${cfg.h}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  const maskId = `bearmask-${++svgUid}`;
  let html = `<defs><mask id="${maskId}" maskContentUnits="objectBoundingBox">
      <image href="${BEAR_MASK}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></mask></defs>
    <image href="${cfg.img}" x="0" y="0" width="${cfg.w}" height="${cfg.h}"/>`;
  const label = [];
  ["main", "massage"].forEach(kind => {
    const st = treeState(name, kind);
    st.onTree.forEach((e, i) => { html += stickerAt(cfg[kind][i], e, mini, maskId); });
    label.push(`${TREES[kind].title} ${st.onTree.length}/${st.size}${st.treeNo > 1 ? ` (${st.treeNo}번째)` : ""}`);
  });
  svg.innerHTML = html;
  svg.setAttribute("aria-label", `${name}: ${label.join(", ")}`);
  return label;
}

/* ---------- 갤러리 ---------- */
function renderGallery() {
  const order = PEOPLE.includes(ME) ? [ME, ...PEOPLE.filter(p => p !== ME)] : PEOPLE;
  $("#galleryGrid").innerHTML = order.map(p => `
    <button type="button" class="g-card${p === ME ? " me" : ""}" data-who="${esc(p)}" aria-label="${esc(p)}의 나무 보기">
      <span class="g-scene"><svg class="g-board" role="img"></svg></span>
      <span class="g-name">${esc(p)}${p === ME ? `<em>나</em>` : ""}</span>
    </button>`).join("");
  document.querySelectorAll("#galleryGrid .g-card").forEach(card => {
    paintBoard(card.querySelector(".g-board"), card.dataset.who, true);
  });
}

/* ---------- 개인 페이지 ---------- */
const CHECK_SVG = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5 L8.5 15 L16 6"/></svg>`;

/* ---------- 자동 규칙 ----------
   1) 스케줄 먼저: 날짜·시간을 적어야 체크할 수 있어요.
   2) 시간이 지나야 완료: 적어둔 시간이 지나야 체크할 수 있어요.
   3) 완료 후 수정 금지: 체크하면 시간을 바꾸거나 지울 수 없어요.
      (체크 취소는 언제든 가능 — 시간 제한 없음)
   4) 기록: 일정 등록 시각(dtAt)과 완료 시각(at)을 저장해서 보여줘요.           */
// 체크 취소: 시간 제한 없음 (언제든 다시 눌러 취소 가능)

/* 일정 마감: 그 주가 시작하기 전, 전 주 토요일 낮 12시(오전이 끝나는 시각)가 지나면
   그 주 일정은 새로 적기·지우기·바꾸기 모두 안 돼요. (체크는 시간이 지났으면 가능)
   예) 11/23(월)~11/29 주의 일정 → 11/21(토) 낮 12시까지 정하기                      */
const LOCK_WEEKDAY_OFFSET = -2;  // 그 주 월요일 - 2일 = 전 주 토요일
const LOCK_HOUR = 12;            // 낮 12시
function weekLockTime(n) {
  const w = weekOf(n);
  const d = new Date(w.start);
  d.setDate(d.getDate() + LOCK_WEEKDAY_OFFSET);
  d.setHours(LOCK_HOUR, 0, 0, 0);
  return d;
}
// 마감 규칙은 이 날짜에 시작하는 주부터 적용 (그 전 주들은 규칙이 생기기 전이라 마감 없음)
const LOCK_FROM = "2026-12-07";
const hasDeadline = n => weekOf(n).start >= new Date(LOCK_FROM + "T00:00:00");
const isWeekLocked = n => hasDeadline(n) && Date.now() >= weekLockTime(n).getTime();
// 지금 일정을 적을 수 있는 가장 가까운 주 (이번 주부터 찾음)
function firstOpenWeekWithDeadline() {
  return (WEEKS.find(x => hasDeadline(x.n)) || WEEKS[WEEKS.length - 1]).n;
}
function firstOpenWeek() {
  const cur = pickCurrentWeek();
  const w = WEEKS.find(x => x.n >= cur && !isWeekLocked(x.n));
  return w ? w.n : cur;
}
function fmtLock(n) {
  const d = weekLockTime(n);
  return `${d.getMonth() + 1}/${d.getDate()}(${DAYS[d.getDay()]}) 낮 12시`;
}

function slotState(s, n = WEEK) {
  const now = Date.now();
  if (s.done) {
    return { key: "undo", can: true };   // 체크한 칸은 언제든 다시 눌러 취소할 수 있어요
  }
  if (!s.dt) return isWeekLocked(n)
    ? { key: "closed", can: false, why: "일정 마감이 지나 이 칸은 체크할 수 없어요" }
    : { key: "noTime", can: false, why: "먼저 날짜·시간을 적어 주세요" };
  const t = parseDT(s.dt).getTime();
  if (!isNaN(t) && now < t) return { key: "wait", can: false, why: `${fmtDT(s.dt)} 이후에 체크할 수 있어요` };
  return { key: "ready", can: true };
}

function fmtTS(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, "0");
  const ap = h < 12 ? "오전" : "오후"; h = h % 12 || 12;
  return `${d.getMonth() + 1}/${d.getDate()}(${DAYS[d.getDay()]}) ${ap} ${h}:${m}`;
}

// 기록 칸: 일정 등록 시각 + 체크한 시각(자동) / 아직이면 상태 안내
function recordCell(s, st) {
  const lines = [];
  if (s.dtAt) lines.push(`<span class="rec"><b>일정 등록</b>${esc(fmtTS(s.dtAt))}</span>`);
  if (s.done) lines.push(`<span class="rec done"><b>체크</b>${s.at ? esc(s.atDateOnly ? fmtDay(new Date(s.at)) : fmtTS(s.at)) : "기록 없음"}</span>`);
  if (s.note) lines.push(`<span class="rec note">${esc(s.note)}</span>`);
  else if (st.why) lines.push(`<span class="rec note">${esc(st.why)}</span>`);
  else lines.push(`<span class="rec note ok">지금 체크할 수 있어요</span>`);
  return lines.join("");
}

function renderGroups() {
  const gi = groupIndexOf(WEEK, VIEW);
  const w = weekOf(WEEK);
  const edit = canEdit();
  $("#schedTitle").textContent = `${w.m} ${w.k}주차 ${edit ? "나의" : VIEW + "님의"} 스케줄`;
  $("#schedRange").textContent = w.range;
  $("#schedHint").hidden = !edit;
  $("#viewOnly").hidden = edit;
  $("#viewOnly").textContent = `${VIEW}님의 일정은 보기만 할 수 있어요. 시간 맞출 때 참고하세요.`;
  const locked = isWeekLocked(WEEK);
  const dl = $("#deadline");
  dl.className = "deadline" + (locked ? " closed" : "") + (hasDeadline(WEEK) ? "" : " free");
  const open = firstOpenWeek();
  const jump = locked && open !== WEEK
    ? ` <button type="button" class="dl-jump" data-week="${open}">${weekOf(open).m} ${weekOf(open).k}주차 일정 적으러 가기 →</button>` : "";
  dl.innerHTML = (!hasDeadline(WEEK)
    ? `마감 규칙 적용 전 주라 마감 없이 일정을 적고 바꿀 수 있어요. (${fmtLock(firstOpenWeekWithDeadline())} 마감부터 적용)`
    : locked
      ? `일정 마감(${fmtLock(WEEK)})이 지났어요. 이 주 일정은 더 이상 적거나 바꿀 수 없어요.`
      : `일정 등록·수정 마감: ${fmtLock(WEEK)}`) + jump;
  if (gi < 0) { $("#groups").innerHTML = ""; return; }

  const g = GROUPS[gi];
  const ts = tasksOfGroup(gi);
  let html = `<div class="group${edit ? "" : " readonly"}" style="--gc:${g.color}">`;
  ts.forEach(t => {
    const row = rowOf(WEEK, t.id);
    const k = doneCount(WEEK, t), n = slotCount(t);
    const done = k === n;
    html += `<div class="row${done ? " done" : ""}${t.once ? " massage" : ""}">
      <div class="row-title"><span>${esc(t.name)}</span>
        <em class="badge">${done ? (t.once ? "마사지 나무에 스티커" : "스티커 받음") : `${k}/${n}`}</em></div>
      <div class="sched-table" role="table" aria-label="${esc(t.name)} 일정">
        <div class="st-head" role="row">
          <span role="columnheader">회차</span><span role="columnheader">일정</span>
          <span role="columnheader">완료</span><span role="columnheader">기록</span>
        </div>`;
    slotNums(t).forEach(sn => {
      const s = slotOf(row, sn);
      const st = slotState(s);
      const lockedTime = !!s.done || locked;            // 완료 후 · 마감 후 시간 수정 금지
      const canClick = edit && st.can;
      html += `<div class="slot st-${st.key}" role="row">
        <span class="slot-n" role="cell">${t.once ? "1" : sn}</span>
        <div class="slot-face${s.dt ? " has" : ""}${lockedTime ? " locked" : ""}" role="cell">
          ${s.dt ? `<span>${esc(fmtDT(s.dt))}</span>` : `<span class="ph">${locked ? "마감 (미정)" : edit ? "날짜·시간 정하기" : "미정"}</span>`}
          ${edit && !lockedTime ? `<input type="datetime-local" id="dt-${t.id}-${sn}" class="slot-dt" data-t="${t.id}" data-n="${sn}" value="${esc(s.dt || "")}" aria-label="${esc(t.name)} ${sn}번째 일정">` : ""}
          ${edit && !lockedTime && s.dt ? `<button type="button" class="slot-clear" data-t="${t.id}" data-n="${sn}" aria-label="일정 지우기">×</button>` : ""}
          ${lockedTime ? `<span class="lock" aria-label="수정할 수 없음">🔒</span>` : ""}
        </div>
        <span role="cell" class="chk-cell"><button type="button" class="chk" id="chk-${t.id}-${sn}" data-t="${t.id}" data-n="${sn}" aria-pressed="${!!s.done}"
          aria-label="${esc(t.name)} ${sn}번째 완료"${st.why ? ` title="${esc(st.why)}"` : ""}${canClick ? "" : " disabled"}>${CHECK_SVG}</button></span>
        <div class="slot-rec" role="cell">${recordCell(s, st)}</div>
      </div>`;
    });
    html += `</div></div>`;
  });
  html += `</div>`;
  $("#groups").innerHTML = html;
}

// 시간이 지나 체크 가능해지거나 취소 가능 시간이 끝나면 화면을 다시 그림
function slotSignature() {
  if (!VIEW || VIEW === ADMIN_VIEW) return "";
  const gi = groupIndexOf(WEEK, VIEW);
  if (gi < 0) return "";
  return (isWeekLocked(WEEK) ? "L" : "O") + tasksOfGroup(gi).map(t => slotNums(t).map(n => slotState(slotOf(rowOf(WEEK, t.id), n)).key).join(",")).join("|");
}
let lastSig = "";
setInterval(() => {
  if (!ready) return;
  const sig = slotSignature();
  const a = document.activeElement;
  const busy = a && a.closest && a.closest("#groups") && a.tagName === "INPUT";
  if (sig !== lastSig && !busy) { lastSig = sig; renderGroups(); }
}, 20000);

function renderPerson() {
  const counts = ["main", "massage"].map(k => {
    const st = treeState(VIEW, k);
    const custom = TREE_IMAGES[VIEW] && st.size !== TREES[k].size;   // 항목 이름이 적힌 그림
    const title = custom ? `${k === "main" ? "왼쪽" : "오른쪽"} 나무 (${k === "main" ? "청소·정리" : "마사지 섬김"})` : TREES[k].title;
    return `<span><b>${title}</b> ${st.onTree.length} / ${st.size}${st.onTree.length >= st.size ? " 완성!" : ""}${st.treeNo > 1 ? ` · ${st.treeNo}번째 나무` : ""}</span>`;
  });
  paintBoard($("#board"), VIEW, false);
  $("#boardCounts").innerHTML = counts.join("");
  renderTabs();
  renderGroups();
}

function renderHud() {
  $("#meChip").textContent = ME;
  $("#myBtn").hidden = isAdmin() || VIEW === ME;
  $("#backBtn").hidden = !VIEW;
  $("#adminBtn").hidden = !isAdmin() || VIEW === ADMIN_VIEW;
}

/* ---------- 관리자 화면: 비밀번호 관리 ---------- */
function renderAdmin() {
  $("#adminList").innerHTML = PEOPLE.map(p => {
    const has = !!pinOf(p);
    const k = esc(keyOf(p));
    return `<li class="adm-row">
      <span class="adm-name">${esc(p)}</span>
      <span class="adm-state ${has ? "on" : "off"}">${has ? "비밀번호 있음" : "아직 없음"}</span>
      <form class="adm-set" data-who="${esc(p)}" autocomplete="off">
        <label class="sr-only" for="adm-${k}">${esc(p)} 새 비밀번호</label>
        <input id="adm-${k}" class="pin" type="text" inputmode="numeric" maxlength="4" placeholder="새 비번 4자리">
        <button type="submit" class="btn-mini">정하기</button>
      </form>
      <button type="button" class="btn-ghost adm-reset" data-who="${esc(p)}"${has ? "" : " disabled"}>초기화</button>
    </li>`;
  }).join("");
  bindPinInputs($("#adminList"));
}

async function adminSetPin(name, pin) {
  if (!isAdmin()) return;
  if (!PIN_RE.test(pin)) { toast("비밀번호는 숫자 4자리로 정해 주세요."); return; }
  try { await Store.set(`pins/${keyOf(name)}`, await hashPin(name, pin)); }
  catch (e) { toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요."); return; }
  toast(`${name}님 비밀번호를 ${pin}(으)로 정했어요. 본인에게 알려 주세요.`);
}
async function adminResetPin(name) {
  if (!isAdmin()) return;
  try { await Store.set(`pins/${keyOf(name)}`, null); }
  catch (e) { toast("초기화하지 못했어요. 인터넷 연결을 확인해 주세요."); return; }
  toast(`${name}님 비밀번호를 지웠어요. 다음에 들어올 때 새로 정하게 돼요.`);
}

function renderModeBadges() {
  const demo = Store.mode === "demo";
  const el = $("#modeStart");
  el.classList.toggle("err", !!Store.error);
  el.hidden = !demo;                       // 잘 연결되면 아무 글자도 안 보여요
  el.textContent = !demo ? ""
    : Store.error ? `Firebase 연결 실패: ${Store.error} · 지금은 데모 모드예요`
    : "데모 모드 · 이 기기 브라우저에만 저장돼요 (app.js에 Realtime Database 주소를 넣으면 실시간 공유)";
}

function renderAll() {
  const admin = VIEW === ADMIN_VIEW;
  $("#galleryView").hidden = !!VIEW;
  $("#personView").hidden = !VIEW || admin;
  $("#adminView").hidden = !admin;
  if (admin) renderAdmin(); else if (VIEW) renderPerson(); else renderGallery();
  renderHud();
  popKeys = new Set();
}

/* 화면 이동은 주소 끝(#)으로 해요. 그래서 브라우저 뒤로가기를 누르면 갤러리로 돌아와요.
   (없음) = 갤러리, #p0 ~ #p5 = 그 사람 페이지, #pins = 관리자 비밀번호 관리        */
function routeFor(view) {
  if (view === ADMIN_VIEW) return "pins";
  const i = PEOPLE.indexOf(view);
  return i < 0 ? "" : "p" + i;
}
let fromGallery = false;   // 갤러리에서 들어왔으면 화살표 = 브라우저 뒤로가기와 똑같이
function go(view) {
  fromGallery = !VIEW && !!view;
  const h = routeFor(view);
  if (("#" + h) === location.hash || (!h && !location.hash)) { applyRoute(); return; }
  if (h) location.hash = h;
  else history.pushState(null, "", location.pathname + location.search);
  applyRoute();
}
function applyRoute() {
  if (!ready) return;
  const h = location.hash.replace("#", "");
  let next = "";
  if (h === "pins" && isAdmin()) next = ADMIN_VIEW;
  else if (/^p\d+$/.test(h) && PEOPLE[+h.slice(1)]) next = PEOPLE[+h.slice(1)];
  if (next !== VIEW) {
    VIEW = next;
    if (next && next !== ADMIN_VIEW) { WEEK = pickCurrentWeek(); scrollTabs = true; }
    renderAll();
    window.scrollTo(0, 0);
  }
}
window.addEventListener("hashchange", applyRoute);
window.addEventListener("popstate", applyRoute);
const openPerson = name => go(name);
const openGallery = () => go("");

/* =========================================================
   스티커 지급 감지
   ========================================================= */
function onDataChange(d) {
  DATA = d || {};
  const now = stickerSet();
  if (prevDone && ready) {
    [...now].filter(k => !prevDone.has(k)).forEach(k => {
      const [w, tid] = k.split(":");
      const t = TASKS.find(x => x.id === tid);
      if (taskOwner(+w, t) !== ME) return;          // 내 스티커만 알림
      popKeys.add(k);
      const kind = treeOfTask(t);
      toast(`${TREES[kind].title}에 스티커! · ${t.name}`);
      const n = earnedList(ME, kind).length;
      if (n > 0 && n % sizeFor(ME, kind) === 0) setTimeout(() => toast(`${TREES[kind].title}가 완성됐어요! 수고했어요`), 1400);
    });
  }
  prevDone = now;
  if (ready) renderAll();
}

let toastTimer;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

/* =========================================================
   로그인 / 이벤트
   ========================================================= */
/* ---------- 비밀번호 (숫자 4자리) ----------
   처음 들어오는 사람은 비밀번호를 정하고, 그다음부터는 이름 + 비밀번호로 들어와요.
   Firebase에는 비밀번호 자체가 아니라 암호화한 값(해시)만 저장돼요: pins/{이름}
   비밀번호를 잊으면 관리자가 Firebase에서 pins/{이름}을 지우면 다시 정할 수 있어요. */
const LS_AUTH = "forest.auth";
const PIN_RE = /^\d{4}$/;
let pendingName = "";
let failCount = 0, lockUntil = 0;

async function hashPin(name, pin) {
  const text = `forest-of-patience:${name}:${pin}`;
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  } catch (e) {
    // 아주 오래된 브라우저용 예비 방식
    let h = 2166136261;
    for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return "f" + (h >>> 0).toString(16);
  }
}
const pinOf = name => (DATA.pins || {})[keyOf(name)] || "";

function showErr(msg) { const e = $("#loginErr"); e.textContent = msg; e.hidden = !msg; }

function showNameStep() {
  pendingName = "";
  $("#loginForm").hidden = false;
  $("#pinForm").hidden = true;
  $("#nameInput").value = "";
  showErr("");
}

function showPinStep(name) {
  pendingName = name;
  const isNew = !pinOf(name);
  $("#loginForm").hidden = true;
  $("#pinForm").hidden = false;
  $("#pinWho").textContent = name;
  $("#pinMsg").textContent = isNew
    ? (name === ADMIN ? "관리자 비밀번호를 처음 정해 주세요. 꼭 기억해 두세요."
                      : "처음 오셨네요! 앞으로 쓸 비밀번호 숫자 4자리를 정해 주세요.")
    : "비밀번호 숫자 4자리를 입력해 주세요.";
  $("#pin2Row").hidden = !isNew;
  $("#pinInput").value = ""; $("#pin2Input").value = "";
  $("#pinSubmit").textContent = isNew ? "비밀번호 정하고 들어가기" : "들어가기";
  showErr("");
  setTimeout(() => $("#pinInput").focus(), 30);
}

function submitName(raw) {
  const name = (raw || "").trim().replace(/\s+/g, "").slice(0, 12);
  if (!name) return;
  if (!PEOPLE.includes(name) && name !== ADMIN) { showErr(`'${name}' 이름이 명단에 없어요. 이름을 정확히 입력해 주세요.`); return; }
  showPinStep(name);
}

async function submitPin() {
  const name = pendingName;
  const pin = $("#pinInput").value.trim();
  if (Date.now() < lockUntil) {
    showErr(`비밀번호를 여러 번 틀렸어요. ${Math.ceil((lockUntil - Date.now()) / 1000)}초 뒤에 다시 해 주세요.`);
    return;
  }
  if (!PIN_RE.test(pin)) { showErr("비밀번호는 숫자 4자리예요."); return; }
  const h = await hashPin(name, pin);
  const saved = pinOf(name);
  if (!saved) {
    if ($("#pin2Input").value.trim() !== pin) { showErr("두 번 입력한 비밀번호가 달라요. 다시 확인해 주세요."); return; }
    try { await Store.set(`pins/${keyOf(name)}`, h); }
    catch (e) { showErr("비밀번호를 저장하지 못했어요. 인터넷 연결을 확인해 주세요."); return; }
    enter(name, h, "비밀번호를 정했어요. ");
    return;
  }
  if (h !== saved) {
    failCount++;
    if (failCount >= 5) { lockUntil = Date.now() + 30000; failCount = 0; }
    showErr("비밀번호가 맞지 않아요.");
    $("#pinInput").value = "";
    return;
  }
  failCount = 0;
  enter(name, h, "");
}

function enter(name, h, prefix) {
  ME = name;
  try { localStorage.setItem(LS_ME, ME); localStorage.setItem(LS_AUTH, h); } catch (e) {}
  Store.set(`players/${keyOf(ME)}`, { name: ME, lastSeen: Date.now() });
  VIEW = "";
  $("#start").hidden = true;
  $("#game").hidden = false;
  ready = true;
  renderAll();
  if (name === ADMIN && !location.hash) go(ADMIN_VIEW);   // 관리자는 관리자 화면부터
  else applyRoute();                                       // 새로고침해도 보던 화면 그대로
  window.scrollTo(0, 0);
  toast(`${prefix}${ME}님, 인내의 숲에 오신 걸 환영해요!`);
}

function logout() {
  try { localStorage.removeItem(LS_ME); localStorage.removeItem(LS_AUTH); } catch (e) {}
  ME = ""; VIEW = ""; ready = false;
  history.replaceState(null, "", location.pathname + location.search);
  $("#game").hidden = true;
  $("#start").hidden = false;
  showNameStep();
}

/* 비밀번호 바꾸기 */
function openPinChange() {
  ["#curPin", "#newPin", "#newPin2"].forEach(id => { $(id).value = ""; });
  $("#pinChangeErr").hidden = true;
  $("#pinDialog").hidden = false;
  setTimeout(() => $("#curPin").focus(), 30);
}
async function savePinChange() {
  const err = $("#pinChangeErr");
  const fail = m => { err.textContent = m; err.hidden = false; };
  const cur = $("#curPin").value.trim(), n1 = $("#newPin").value.trim(), n2 = $("#newPin2").value.trim();
  if ((await hashPin(ME, cur)) !== pinOf(ME)) return fail("지금 비밀번호가 맞지 않아요.");
  if (!PIN_RE.test(n1)) return fail("새 비밀번호는 숫자 4자리로 정해 주세요.");
  if (n1 !== n2) return fail("새 비밀번호 두 개가 서로 달라요.");
  const h = await hashPin(ME, n1);
  try { await Store.set(`pins/${keyOf(ME)}`, h); } catch (e) { return fail("저장하지 못했어요. 인터넷 연결을 확인해 주세요."); }
  try { localStorage.setItem(LS_AUTH, h); } catch (e) {}
  $("#pinDialog").hidden = true;
  toast("비밀번호를 바꿨어요.");
}

// 비밀번호 칸에는 숫자만 4자리까지
function bindPinInputs(root) {
  root.querySelectorAll("input.pin").forEach(el => {
    if (el.dataset.pinBound) return;
    el.dataset.pinBound = "1";
    el.addEventListener("input", () => { el.value = el.value.replace(/\D/g, "").slice(0, 4); });
  });
}

function bindEvents() {
  $("#loginForm").addEventListener("submit", e => { e.preventDefault(); submitName($("#nameInput").value); });
  $("#pinForm").addEventListener("submit", e => { e.preventDefault(); submitPin(); });
  $("#pinBack").addEventListener("click", showNameStep);
  $("#pinChangeBtn").addEventListener("click", openPinChange);
  $("#pinCancel").addEventListener("click", () => { $("#pinDialog").hidden = true; });
  $("#pinChangeForm").addEventListener("submit", e => { e.preventDefault(); savePinChange(); });
  bindPinInputs(document);
  $("#adminBtn").addEventListener("click", () => go(ADMIN_VIEW));
  $("#backBtn").addEventListener("click", () => {
    if (fromGallery) { fromGallery = false; history.back(); }
    else go("");
  });
  $("#adminList").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target.closest(".adm-set");
    if (f) adminSetPin(f.dataset.who, f.querySelector("input").value.trim());
  });
  $("#adminList").addEventListener("click", e => {
    const b = e.target.closest(".adm-reset");
    if (b) adminResetPin(b.dataset.who);
  });
  $("#logoutBtn").addEventListener("click", logout);
  $("#myBtn").addEventListener("click", () => openPerson(ME));
  $("#galleryGrid").addEventListener("click", e => {
    const c = e.target.closest(".g-card");
    if (c) openPerson(c.dataset.who);
  });

  $("#weekTabs").addEventListener("click", e => {
    const b = e.target.closest("button[data-week]");
    if (!b) return;
    WEEK = +b.dataset.week;
    renderAll();
  });
  $("#deadline").addEventListener("click", e => {
    const b = e.target.closest(".dl-jump");
    if (!b) return;
    WEEK = +b.dataset.week; scrollTabs = true; renderAll();
  });
  $("#todayBtn").addEventListener("click", () => { WEEK = pickCurrentWeek(); scrollTabs = true; renderAll(); });

  const groups = $("#groups");
  groups.addEventListener("click", e => {
    if (!canEdit()) return;                          // 다른 사람 것은 수정 불가
    const chk = e.target.closest(".chk");
    if (chk) {
      const { t, n } = chk.dataset;
      const task = TASKS.find(x => x.id === t);
      if (taskOwner(WEEK, task) !== ME) return;
      const slot = slotOf(rowOf(WEEK, t), n);
      const cur = !!slot.done;
      const st = slotState(slot);
      if (!st.can) { if (st.why) toast(st.why); return; }
      const base = `weeks/w${WEEK}/rows/${t}/s${n}`;
      chk.setAttribute("aria-pressed", String(!cur));   // 누르자마자 바로 보이게
      Store.update({
        [`${base}/done`]: cur ? null : true,
        [`${base}/by`]: cur ? null : ME,
        [`${base}/at`]: cur ? null : Date.now()
      }).catch(err => {
        chk.setAttribute("aria-pressed", String(cur));
        toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요.");
        console.error(err);
      });
      return;
    }
    const clr = e.target.closest(".slot-clear");
    if (clr) {
      e.stopPropagation();
      if (slotOf(rowOf(WEEK, clr.dataset.t), clr.dataset.n).done) return;   // 완료 후 수정 금지
      if (isWeekLocked(WEEK)) { toast("일정 마감이 지나 지울 수 없어요."); renderGroups(); return; }
      const base = `weeks/w${WEEK}/rows/${clr.dataset.t}/s${clr.dataset.n}`;
      Store.update({ [`${base}/dt`]: null, [`${base}/dtAt`]: null });
      return;
    }
    const dt = e.target.closest(".slot-dt");
    if (dt && dt.showPicker) { try { dt.showPicker(); } catch (err) {} }
  });
  groups.addEventListener("change", e => {
    if (!canEdit()) return;
    const el = e.target;
    if (el.classList.contains("slot-dt")) {
      if (slotOf(rowOf(WEEK, el.dataset.t), el.dataset.n).done) return;     // 완료 후 수정 금지
      if (isWeekLocked(WEEK)) { toast("일정 마감이 지나 적거나 바꿀 수 없어요."); renderGroups(); return; }
      const base = `weeks/w${WEEK}/rows/${el.dataset.t}/s${el.dataset.n}`;
      Store.update({ [`${base}/dt`]: el.value || null, [`${base}/dtAt`]: el.value ? Date.now() : null });
    }
  });
}

/* =========================================================
   시작
   ========================================================= */
(async function boot() {
  bindEvents();
  Store.onData(onDataChange);
  Store.onConn(c => {
    const el = $("#syncBadge");
    if (Store.mode === "demo") {
      el.className = "sync" + (Store.error ? " off" : "");
      el.textContent = Store.error ? "연결 실패 · 데모 모드" : "데모 모드";
      el.title = Store.error || "";
      return;
    }
    el.className = "sync " + (c ? "on" : "off");
    el.textContent = c ? "실시간 연결" : "연결 끊김";
  });
  await Store.init();
  renderModeBadges();
  // 데이터가 처음 도착하면 지난 기록 가져오기 (한 번만)
  const waitImport = () => (DATA.meta ? applyImports() : setTimeout(waitImport, 50));
  waitImport();
  // 이 기기에서 이미 들어온 적이 있고, 그 사이 비밀번호가 바뀌지 않았으면 바로 입장
  let saved = "", auth = "";
  try { saved = localStorage.getItem(LS_ME) || ""; auth = localStorage.getItem(LS_AUTH) || ""; } catch (e) {}
  if (saved && auth && (PEOPLE.includes(saved) || saved === ADMIN)) {
    const wait = () => {
      if (!DATA.meta) return setTimeout(wait, 50);
      if (pinOf(saved) && pinOf(saved) === auth) enter(saved, auth, "");
    };
    wait();
  }
})();
