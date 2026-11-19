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
function fmtDT(v) {
  if (!v) return "";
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

function treeState(name, kind) {
  const T = TREES[kind];
  const earned = earnedList(name, kind);
  // 한 그루를 다 채우면 다음 나무로
  const treeNo = earned.length === 0 ? 1 : Math.ceil(earned.length / T.size);
  return { treeNo, onTree: earned.slice((treeNo - 1) * T.size, treeNo * T.size), total: earned.length };
}

function paintTree(svg, name, kind, opts) {
  const T = TREES[kind];
  const st = treeState(name, kind);
  const r = treeSVG(kind, st.onTree, st.treeNo, opts);
  svg.setAttribute("viewBox", `0 0 ${r.W} ${r.H}`);
  svg.style.setProperty("--w", r.W);
  svg.innerHTML = r.svg;
  svg.setAttribute("aria-label", `${name}의 ${T.title}, ${T.size}칸 중 ${r.filled}개 붙음`);
  svg.parentElement.classList.toggle("full", r.full);
}

/* ---------- 갤러리 ---------- */
function renderGallery() {
  const order = PEOPLE.includes(ME) ? [ME, ...PEOPLE.filter(p => p !== ME)] : PEOPLE;
  $("#galleryGrid").innerHTML = order.map(p => `
    <button type="button" class="g-card${p === ME ? " me" : ""}" data-who="${esc(p)}" aria-label="${esc(p)}의 나무 보기">
      <span class="g-scene">
        <span class="g-trees">
          <span class="g-tree"><svg data-kind="main"></svg></span>
          <span class="g-tree"><svg data-kind="massage"></svg></span>
        </span>
        <span class="g-ground"></span>
      </span>
      <span class="g-name">${esc(p)}${p === ME ? `<em>나</em>` : ""}</span>
      <span class="g-sub">★ ${earnedList(p, "main").length} · ♥ ${earnedList(p, "massage").length}</span>
    </button>`).join("");
  document.querySelectorAll("#galleryGrid .g-card").forEach(card => {
    card.querySelectorAll("svg").forEach(svg => paintTree(svg, card.dataset.who, svg.dataset.kind, { mini: true }));
  });
}

/* ---------- 개인 페이지 ---------- */
const CHECK_SVG = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5 L8.5 15 L16 6"/></svg>`;

function renderGroups() {
  const gi = groupIndexOf(WEEK, VIEW);
  const w = weekOf(WEEK);
  const edit = canEdit();
  $("#schedTitle").textContent = `${w.m} ${w.k}주차 ${edit ? "나의" : VIEW + "님의"} 스케줄`;
  $("#schedRange").textContent = w.range;
  $("#schedHint").hidden = !edit;
  $("#viewOnly").hidden = edit;
  $("#viewOnly").textContent = `${VIEW}님의 일정은 보기만 할 수 있어요. 시간 맞출 때 참고하세요.`;
  if (gi < 0) { $("#groups").innerHTML = ""; return; }

  const g = GROUPS[gi];
  const ts = tasksOfGroup(gi);
  const dis = edit ? "" : " disabled";
  let html = `<div class="group${edit ? "" : " readonly"}" style="--gc:${g.color}">`;
  ts.forEach(t => {
    const row = rowOf(WEEK, t.id);
    const k = doneCount(WEEK, t), n = slotCount(t);
    const done = k === n;
    html += `<div class="row${done ? " done" : ""}${t.once ? " massage" : ""}">
      <div class="row-title"><span>${esc(t.name)}</span>
        <em class="badge">${done ? (t.once ? "마사지 나무에 스티커" : "스티커 받음") : `${k}/${n}`}</em></div>
      <div class="slots${t.once ? " one" : ""}">`;
    slotNums(t).forEach(sn => {
      const s = slotOf(row, sn);
      html += `<div class="slot">
        ${t.once ? "" : `<span class="slot-n">${sn}</span>`}
        <div class="slot-face${s.dt ? " has" : ""}">
          ${s.dt ? `<span>${esc(fmtDT(s.dt))}</span>` : `<span class="ph">${edit ? "날짜·시간" : "미정"}</span>`}
          ${edit ? `<input type="datetime-local" id="dt-${t.id}-${sn}" class="slot-dt" data-t="${t.id}" data-n="${sn}" value="${esc(s.dt || "")}" aria-label="${esc(t.name)} ${sn}번째 일정">` : ""}
          ${edit && s.dt ? `<button type="button" class="slot-clear" data-t="${t.id}" data-n="${sn}" aria-label="일정 지우기">×</button>` : ""}
        </div>
        <button type="button" class="chk" id="chk-${t.id}-${sn}" data-t="${t.id}" data-n="${sn}" aria-pressed="${!!s.done}" aria-label="${esc(t.name)} ${sn}번째 완료"${dis}>${CHECK_SVG}</button>
      </div>`;
    });
    html += `</div></div>`;
  });
  html += `</div>`;
  $("#groups").innerHTML = html;
}

function renderPerson() {
  paintTree($("#tree-main"), VIEW, "main");
  paintTree($("#tree-massage"), VIEW, "massage");
  $("#sceneName").textContent = VIEW === ME ? `${VIEW} (나)` : VIEW;
  renderTabs();
  renderGroups();
}

function renderHud() {
  if (isAdmin()) {
    $("#meChip").innerHTML = `${esc(ME)}`;
  } else {
    const a = earnedList(ME, "main").length, b = earnedList(ME, "massage").length;
    $("#meChip").innerHTML = `${esc(ME)} <b>★ ${a}</b><i>♥ ${b}</i>`;
  }
  $("#galleryBtn").hidden = !VIEW;
  $("#myBtn").hidden = isAdmin() || VIEW === ME;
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
  el.textContent = !demo ? "Firebase 실시간 연동 중"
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

function openPerson(name) {
  VIEW = name;
  WEEK = pickCurrentWeek();
  scrollTabs = true;
  renderAll();
  window.scrollTo(0, 0);
}
function openGallery() {
  VIEW = "";
  renderAll();
  window.scrollTo(0, 0);
}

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
      if (n > 0 && n % TREES[kind].size === 0) setTimeout(() => toast(`${TREES[kind].title}가 완성됐어요! 수고했어요`), 1400);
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
  VIEW = name === ADMIN ? ADMIN_VIEW : "";   // 들어오면 갤러리부터 (관리자는 관리자 화면)
  $("#start").hidden = true;
  $("#game").hidden = false;
  ready = true;
  renderAll();
  window.scrollTo(0, 0);
  toast(`${prefix}${ME}님, 인내의 숲에 오신 걸 환영해요!`);
}

function logout() {
  try { localStorage.removeItem(LS_ME); localStorage.removeItem(LS_AUTH); } catch (e) {}
  ME = ""; VIEW = ""; ready = false;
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
  $("#adminBtn").addEventListener("click", () => { VIEW = ADMIN_VIEW; renderAll(); window.scrollTo(0, 0); });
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
  $("#galleryBtn").addEventListener("click", openGallery);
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
  $("#todayBtn").addEventListener("click", () => { WEEK = pickCurrentWeek(); scrollTabs = true; renderAll(); });

  const groups = $("#groups");
  groups.addEventListener("click", e => {
    if (!canEdit()) return;                          // 다른 사람 것은 수정 불가
    const chk = e.target.closest(".chk");
    if (chk) {
      const { t, n } = chk.dataset;
      const task = TASKS.find(x => x.id === t);
      if (taskOwner(WEEK, task) !== ME) return;
      const cur = !!slotOf(rowOf(WEEK, t), n).done;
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
      Store.set(`weeks/w${WEEK}/rows/${clr.dataset.t}/s${clr.dataset.n}/dt`, null);
      return;
    }
    const dt = e.target.closest(".slot-dt");
    if (dt && dt.showPicker) { try { dt.showPicker(); } catch (err) {} }
  });
  groups.addEventListener("change", e => {
    if (!canEdit()) return;
    const el = e.target;
    if (el.classList.contains("slot-dt")) {
      Store.set(`weeks/w${WEEK}/rows/${el.dataset.t}/s${el.dataset.n}/dt`, el.value || null);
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
