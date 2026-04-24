/* ═══════════════════════════════════════════════
   state.js — Android/PWA version
   All data stored in localStorage. No server needed.
   Implements the same api() interface as the PC version.
═══════════════════════════════════════════════ */

/* ── Constants (identical to PC version) ── */
const EMOJI_CATS = [
  { label:'🏠', name:'בית', emojis:['🍽️','🥄','🍳','🧹','🧽','🪣','🧺','🧴','🧻','🪥','🚿','🛁','🪤','🔧','🪜','🛏️','🪑','🚪','🪟','💡','🕯️','🛋️','📦','🗑️','🧯'] },
  { label:'🌿', name:'טבע', emojis:['🌱','🌻','🌸','🌿','🍃','💐','🌷','🌾','🍂','🍁','🌲','🎋','🪴','🐕','🐈','🐠','🐇','🐓','🐝','🦋'] },
  { label:'⭐', name:'כיף', emojis:['⭐','🌟','✨','🎯','🎉','🎊','🏆','🥇','🎁','💎','🦄','🌈','🎠','🎡','🎢','🎪','🎭','🎨','🎮','🕹️'] },
  { label:'🍎', name:'אוכל', emojis:['🍎','🍊','🍋','🍇','🍓','🥦','🥕','🥑','🍕','🍔','🌮','🍜','🍣','🧁','🍰','🍦','🍬','🍩','🥐','☕'] },
  { label:'⚽', name:'ספורט', emojis:['⚽','🏀','🎾','🏐','🥊','🏋️','🤸','🚴','🏊','🧘','⛷️','🎿','🛹','🏄','🤽','🧗','🏇','🥋','🏌️','🎣'] },
];
const KID_AVATARS = ['👦','👧','🧒','👶','🦁','🐯','🦊','🐸','🦋','🐬','🦕','🐉','🤖','👾','🧙','🧚','🧜','🦸','🧑‍🚀','🎅'];
const COLORS      = ['#FF6B6B','#4ECDC4','#FFE66D','#A78BFA','#FF8C42','#4FC3F7','#FF6B9D','#66BB6A','#FF7043','#26C6DA'];
const DAY_VALS    = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const DAY_HE_A    = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];

/* ── App state (mutable) ── */
const S = {
  currentChild:  null,
  currentChore:  null,
  activeRuns:    [],
  ssTimer:       null,
  SS_DELAY:      3 * 60 * 1000,
  parentAuthed:  false,
  selAvatar:     '⭐',
  selColor:      '#FF8C42',
  selPhoto:      null,
  rewChildId:    null,
  selDays:       new Set(),
  emojiCatIdx:   0,
  choreSortCol:  'title',   choreSortDir: 'asc',
  rewSortCol:    'points_cost', rewSortDir: 'asc',
  childSortCol:  'name',    childSortDir: 'asc',
};

/* ── Cached API data ── */
let _allChores       = [];
let _allRewards      = [];
let _allRewardClaims = [];
let _allChildren     = [];

function _findChildById(id)  { return _allChildren.find(c => c.id === id) || null; }
function _findChoreById(id)  { return _allChores.find(c => c.id === id)   || null; }
function _findRewardById(id) { return _allRewards.find(r => r.id === id)  || null; }

/* ══════════════════════════════════════════════
   LOCAL DATABASE (localStorage)
══════════════════════════════════════════════ */

const DB_KEY = 'kids_chores_db';

const EMPTY_DB = {
  children: [],
  chores: [],
  chore_runs: [],
  rewards: [],
  reward_claims: [],
  points_history: [],
  mishna_tasks: [],
  mishna_items: [],
  settings: { parent_password: '1234', last_weekly_reset: null },
};

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return JSON.parse(JSON.stringify(EMPTY_DB));
    const db = JSON.parse(raw);
    db.mishna_tasks  = db.mishna_tasks  || [];
    db.mishna_items  = db.mishna_items  || [];
    db.reward_claims = db.reward_claims || [];
    db.points_history = db.points_history || [];
    db.settings = db.settings || { parent_password: '1234', last_weekly_reset: null };
    return db;
  } catch { return JSON.parse(JSON.stringify(EMPTY_DB)); }
}

function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

/* ── Helpers ── */

function genId() {
  return Math.random().toString(36).slice(2, 10);
}

function nowStr() {
  return new Date().toISOString();
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function calcAge(birthdate) {
  try {
    const b = new Date(birthdate);
    const t = new Date();
    let age = t.getFullYear() - b.getFullYear();
    if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age--;
    return Math.max(0, age);
  } catch { return 0; }
}

function isBirthdayToday(birthdate) {
  try {
    const b = new Date(birthdate);
    const t = new Date();
    return b.getMonth() === t.getMonth() && b.getDate() === t.getDate();
  } catch { return false; }
}

const DAY_HE_MAP = {
  sunday:'ראשון', monday:'שני', tuesday:'שלישי',
  wednesday:'רביעי', thursday:'חמישי', friday:'שישי', saturday:'שבת'
};

function todayDayName() {
  return ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][new Date().getDay()];
}

function migrateChild(c) {
  c = { ...c };
  if (!c.birthdate) {
    const age = c.age || 8;
    c.birthdate = `${new Date().getFullYear() - age}-01-01`;
  }
  c.age = calcAge(c.birthdate);
  c.total_points       = c.total_points       ?? c.points ?? 0;
  c.total_chores       = c.total_chores       ?? 0;
  c.total_time_minutes = c.total_time_minutes ?? 0;
  c.weekly_points      = c.weekly_points      ?? 0;
  c.weekly_chores      = c.weekly_chores      ?? 0;
  c.photo              = c.photo              ?? null;
  c.gender             = c.gender             ?? '';
  return c;
}

function migrateChore(ch) {
  ch = { ...ch };
  ch.max_takers          = ch.max_takers          ?? 1;
  ch.duration_minutes    = ch.duration_minutes    ?? 30;
  ch.max_per_child_per_day = ch.max_per_child_per_day ?? 1;
  ch.enabled             = ch.enabled             ?? true;
  ch.gender_filter       = ch.gender_filter       ?? 'all';
  ch.allowed_child_ids   = ch.allowed_child_ids   ?? [];
  return ch;
}

function migrateReward(r) {
  r = { ...r };
  r.gender_filter     = r.gender_filter     ?? 'all';
  r.allowed_child_ids = r.allowed_child_ids ?? [];
  r.photo             = r.photo             ?? null;
  return r;
}

function childEligibleForChore(child, ch) {
  const allowed = ch.allowed_child_ids || [];
  if (allowed.length) return allowed.includes(child.id);
  const gf = ch.gender_filter || 'all';
  if (gf === 'boys')  return child.gender === 'boy';
  if (gf === 'girls') return child.gender === 'girl';
  return true;
}

function childEligibleForReward(child, rew) {
  const allowed = rew.allowed_child_ids || [];
  if (allowed.length) return allowed.includes(child.id);
  const gf = rew.gender_filter || 'all';
  if (gf === 'boys')  return child.gender === 'boy';
  if (gf === 'girls') return child.gender === 'girl';
  return true;
}

function choreTimeStatus(ch) {
  const now = new Date();
  const todayDay = todayDayName();

  let windowEndIso = '';
  try {
    const [sh, sm] = ch.time_start.split(':').map(Number);
    const [eh, em] = ch.time_end.split(':').map(Number);
    const winStart = new Date(now); winStart.setHours(sh, sm, 0, 0);
    const winEnd   = new Date(now); winEnd.setHours(eh, em, 0, 0);
    const earliest = new Date(winStart.getTime() - 30 * 60000);
    windowEndIso = winEnd.toISOString();

    if (now < earliest) {
      const diff = Math.round((earliest - now) / 60000);
      return [false, `ניתן לקחת מ-${pad(sh)}:${pad(sm)} (עוד ${diff} דק')`, ''];
    }
    if (now > winEnd) {
      return [false, `חלון הזמן הסתיים ב-${ch.time_end}`, ''];
    }
  } catch {}

  const rep  = ch.repeat_type || 'daily';
  const days = (ch.repeat_days || []).map(d => d.toLowerCase());

  if (rep === 'weekly') {
    if (days.length && !days.includes(todayDay))
      return [false, 'ימים: ' + days.map(d => DAY_HE_MAP[d] || d).join(', '), ''];
  }
  if (rep === 'every_n_weeks') {
    const interval = ch.repeat_interval || 1;
    if (days.length && !days.includes(todayDay))
      return [false, 'ימים: ' + days.map(d => DAY_HE_MAP[d] || d).join(', '), ''];
    const epoch = new Date('2024-01-07');
    const weeksSince = Math.floor((new Date() - epoch) / (7 * 86400000));
    if (weeksSince % interval !== 0)
      return [false, `כל ${interval} שבועות`, ''];
  }
  return [true, '', windowEndIso];
}

function pad(n) { return String(n).padStart(2, '0'); }

function choreTakenToday(ch, allRuns, childId) {
  if (ch.repeat_type === 'once') return false;
  const mt  = ch.max_takers ?? 1;
  const mpd = ch.max_per_child_per_day ?? 1;
  const today = todayStr();

  if (mt === 1) {
    return allRuns.some(r =>
      r.chore_id === ch.id &&
      ['in_progress','waiting_approval','done'].includes(r.status) &&
      (r.started_at || '').slice(0, 10) === today
    );
  }
  if (mpd === 0) return false;

  const count = allRuns.filter(r =>
    r.chore_id === ch.id &&
    r.child_id === childId &&
    ['in_progress','waiting_approval','done'].includes(r.status) &&
    (r.started_at || '').slice(0, 10) === today
  ).length;
  return count >= mpd;
}

function slotStatus(ch, activeRuns) {
  const mt  = ch.max_takers ?? 1;
  const cnt = activeRuns.filter(r => r.chore_id === ch.id && ['in_progress','waiting_approval'].includes(r.status)).length;
  if (mt === 0) return [true, cnt, 0];
  return [cnt < mt, cnt, mt];
}

function enrich(runs, db) {
  const cm  = Object.fromEntries(db.children.map(c => [c.id, migrateChild(c)]));
  const chm = Object.fromEntries(db.chores.map(c => [c.id, migrateChore(c)]));
  return runs.map(r => ({ ...r, child: cm[r.child_id] || {}, chore: chm[r.chore_id] || {} }));
}

function maybeReset(db) {
  const today = todayStr();
  const last  = db.settings.last_weekly_reset;
  const days  = last ? Math.floor((new Date(today) - new Date(last)) / 86400000) : 999;
  if (days >= 7) {
    db.children.forEach(c => { c.weekly_points = 0; c.weekly_chores = 0; });
    db.settings.last_weekly_reset = today;
    saveDB(db);
  }
}

function apiError(msg) {
  const e = new Error(msg);
  e.detail = msg;
  return e;
}

function heNum(n) {
  const nums = ['','א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','יג','יד','טו','טז','יז','יח','יט','כ','כא','כב','כג','כד','כה','כו','כז','כח','כט','ל'];
  return n < nums.length ? nums[n] : String(n);
}

/* ══════════════════════════════════════════════
   LOCAL API ROUTER — same interface as PC api()
══════════════════════════════════════════════ */

async function api(path, method = 'GET', body = null) {
  return _dispatch(path, method, body);
}

function _dispatch(path, method, body) {
  const db = loadDB();

  /* ── children ── */
  if (method === 'GET' && path === '/api/children') {
    maybeReset(db);
    db.children = db.children.map(migrateChild);
    saveDB(db);
    return db.children;
  }
  if (method === 'GET' && path === '/api/children/birthdays') {
    return db.children.map(migrateChild).filter(c => isBirthdayToday(c.birthdate));
  }
  if (method === 'POST' && path === '/api/children') {
    const nc = {
      id: genId(), name: body.name, birthdate: body.birthdate,
      age: calcAge(body.birthdate), points: 0, total_points: 0,
      total_chores: 0, total_time_minutes: 0, color: body.color || '#FF6B6B',
      avatar: body.avatar || '⭐', weekly_points: 0, weekly_chores: 0,
      photo: body.photo || null, gender: body.gender || '',
    };
    db.children.push(nc);
    saveDB(db);
    return nc;
  }
  {
    const m = path.match(/^\/api\/children\/([^/]+)\/adjust-points$/);
    if (m && method === 'POST') {
      const cid = m[1];
      const delta  = parseInt(body.delta || 0);
      const reason = (body.reason || 'ניהול הורים').trim() || 'ניהול הורים';
      if (delta === 0) throw apiError('דלטא לא יכול להיות 0');
      const child = db.children.find(c => c.id === cid);
      if (!child) throw apiError('Not found');
      child.points       = Math.max(0, (child.points || 0) + delta);
      child.total_points = (child.total_points || 0) + Math.max(delta, 0);
      if (delta > 0) child.weekly_points = (child.weekly_points || 0) + delta;
      db.points_history.push({ id: genId(), child_id: cid, points: delta, reason, date: nowStr() });
      saveDB(db);
      return migrateChild({ ...child });
    }
  }
  {
    const m = path.match(/^\/api\/children\/([^/]+)$/);
    if (m && method === 'PUT') {
      const cid = m[1];
      const child = db.children.find(c => c.id === cid);
      if (!child) throw apiError('Not found');
      Object.assign(child, {
        name: body.name, birthdate: body.birthdate, age: calcAge(body.birthdate),
        color: body.color, avatar: body.avatar, photo: body.photo, gender: body.gender,
      });
      saveDB(db);
      return { ...child };
    }
    if (m && method === 'DELETE') {
      db.children = db.children.filter(c => c.id !== m[1]);
      saveDB(db);
      return { ok: true };
    }
  }

  /* ── chores ── */
  if (method === 'GET' && path === '/api/chores') {
    return db.chores.map(migrateChore);
  }
  {
    const m = path.match(/^\/api\/chores\/for\/([^/]+)$/);
    if (m && method === 'GET') {
      const childId = m[1];
      const child = db.children.map(migrateChild).find(c => c.id === childId);
      if (!child) throw apiError('Child not found');
      const age = child.age;
      const allRuns   = db.chore_runs;
      const allActive = allRuns.filter(r => ['in_progress','waiting_approval'].includes(r.status));
      const childIpIds = new Set(allActive.filter(r => r.child_id === childId).map(r => r.chore_id));
      const today = todayStr();

      return db.chores.map(migrateChore).filter(ch => {
        if (!ch.enabled) return false;
        if (age < (ch.min_age || 0) || age > (ch.max_age || 99)) return false;
        if (!childEligibleForChore(child, ch)) return false;
        if (ch.repeat_type === 'once') {
          if (allRuns.some(r => r.chore_id === ch.id && ['done','waiting_approval','in_progress'].includes(r.status)))
            return false;
        }
        const [avail, reason, winEndIso] = choreTimeStatus(ch);
        const [sok, cnt, mt] = slotStatus(ch, allActive);
        const childTaking  = childIpIds.has(ch.id);
        const takenToday   = choreTakenToday(ch, allRuns, childId);
        const childDailyCount = allRuns.filter(r =>
          r.chore_id === ch.id && r.child_id === childId &&
          ['in_progress','waiting_approval','done'].includes(r.status) &&
          (r.started_at || '').slice(0, 10) === today
        ).length;
        ch.time_available    = avail;
        ch.time_reason       = reason;
        ch.window_end_iso    = winEndIso;
        ch.slot_available    = sok;
        ch.active_count      = cnt;
        ch.max_takers        = mt;
        ch.child_taking      = childTaking;
        ch.taken_today       = takenToday;
        ch.child_daily_count = childDailyCount;
        ch.can_take          = avail && sok && !childTaking && !takenToday;
        return true;
      });
    }
  }
  {
    const m = path.match(/^\/api\/chores\/random\/([^/]+)$/);
    if (m && method === 'GET') {
      const childId = m[1];
      const child = db.children.map(migrateChild).find(c => c.id === childId);
      if (!child) throw apiError('Not found');
      const allRuns   = db.chore_runs;
      const allActive = allRuns.filter(r => ['in_progress','waiting_approval'].includes(r.status));
      const childIp   = new Set(allActive.filter(r => r.child_id === childId).map(r => r.chore_id));
      const pool = db.chores.map(migrateChore).filter(ch => {
        if (!(ch.min_age || 0) <= child.age && child.age <= (ch.max_age || 99)) return false;
        if (!childEligibleForChore(child, ch)) return false;
        if (childIp.has(ch.id)) return false;
        if (ch.repeat_type === 'once' &&
            allRuns.some(r => r.chore_id === ch.id && ['done','waiting_approval','in_progress'].includes(r.status)))
          return false;
        if (choreTakenToday(ch, allRuns, childId)) return false;
        const [avail] = choreTimeStatus(ch);
        if (!avail) return false;
        const [sok] = slotStatus(ch, allActive);
        return sok;
      });
      if (!pool.length) throw apiError('No available chores');
      return pool[Math.floor(Math.random() * pool.length)];
    }
  }
  if (method === 'POST' && path === '/api/chores') {
    const nc = { id: genId(), ...body };
    db.chores.push(nc);
    saveDB(db);
    return nc;
  }
  {
    const m = path.match(/^\/api\/chores\/([^/]+)\/toggle$/);
    if (m && method === 'POST') {
      const ch = db.chores.find(c => c.id === m[1]);
      if (!ch) throw apiError('Not found');
      ch.enabled = !ch.enabled;
      saveDB(db);
      return { id: m[1], enabled: ch.enabled };
    }
  }
  {
    const m = path.match(/^\/api\/chores\/([^/]+)$/);
    if (m && method === 'PUT') {
      const ch = db.chores.find(c => c.id === m[1]);
      if (!ch) throw apiError('Not found');
      const enabled = ch.enabled;
      Object.assign(ch, body);
      ch.enabled = enabled;
      saveDB(db);
      return { ...ch };
    }
    if (m && method === 'DELETE') {
      db.chores = db.chores.filter(c => c.id !== m[1]);
      saveDB(db);
      return { ok: true };
    }
  }

  /* ── runs ── */
  if (method === 'GET' && path === '/api/runs/active') {
    const active = db.chore_runs.filter(r => ['in_progress','waiting_approval'].includes(r.status));
    return enrich(active, db);
  }
  {
    const m = path.match(/^\/api\/runs\/for-child\/([^/]+)$/);
    if (m && method === 'GET') {
      const runs = db.chore_runs.filter(r => r.child_id === m[1] && ['in_progress','waiting_approval'].includes(r.status));
      return enrich(runs, db);
    }
  }
  if (method === 'POST' && path === '/api/runs/start') {
    const { child_id, chore_id } = body;
    const ch    = db.chores.map(migrateChore).find(c => c.id === chore_id);
    const child = db.children.map(migrateChild).find(c => c.id === child_id);
    if (!ch)    throw apiError('Chore not found');
    if (!child) throw apiError('Child not found');
    if (!childEligibleForChore(child, ch)) throw apiError('מטלה זו לא מיועדת לילד זה');
    const [avail, reason] = choreTimeStatus(ch);
    if (!avail) throw apiError(reason);
    const allActive = db.chore_runs.filter(r => ['in_progress','waiting_approval'].includes(r.status));
    if (choreTakenToday(ch, db.chore_runs, child_id)) throw apiError('כבר ביצעת מטלה זו היום');
    const [sok, cnt, mt] = slotStatus(ch, allActive);
    if (!sok) throw apiError(`המטלה תפוסה כרגע (${cnt}/${mt} לוקחים)`);
    if (db.chore_runs.some(r => r.child_id === child_id && r.chore_id === chore_id && r.status === 'in_progress'))
      throw apiError('כבר לוקח מטלה זו');
    const duration = ch.duration_minutes || 30;
    const deadline = new Date(Date.now() + duration * 60000).toISOString();
    const run = { id: genId(), chore_id, child_id, status: 'in_progress', started_at: nowStr(), deadline, finished_at: null, approved: false };
    db.chore_runs.push(run);
    saveDB(db);
    return run;
  }
  if (method === 'GET' && path === '/api/runs/today-summary') {
    const today = todayStr();
    const cm  = Object.fromEntries(db.children.map(c => [c.id, migrateChild(c)]));
    const chm = Object.fromEntries(db.chores.map(c => [c.id, migrateChore(c)]));
    const agg = {};
    db.chore_runs.forEach(r => {
      if (r.status === 'rejected') return;
      if ((r.started_at || '').slice(0, 10) !== today) return;
      agg[r.chore_id] = agg[r.chore_id] || {};
      agg[r.chore_id][r.child_id] = (agg[r.chore_id][r.child_id] || 0) + 1;
    });
    const result = [];
    for (const [chore_id, byChild] of Object.entries(agg)) {
      const ch = chm[chore_id]; if (!ch) continue;
      const total = Object.values(byChild).reduce((a, b) => a + b, 0);
      const by_child = Object.entries(byChild)
        .sort((a, b) => b[1] - a[1])
        .map(([kid, count]) => ({ child: cm[kid] || {}, count }));
      result.push({ chore: ch, total, by_child });
    }
    return result.sort((a, b) => b.total - a.total);
  }
  if (method === 'GET' && (path === '/api/runs/today-detail' || path.startsWith('/api/runs/today-detail?'))) {
    const childIdParam = path.includes('child_id=') ? path.split('child_id=')[1].split('&')[0] : null;
    const today = todayStr();
    const cm  = Object.fromEntries(db.children.map(c => [c.id, migrateChild(c)]));
    const chm = Object.fromEntries(db.chores.map(c => [c.id, migrateChore(c)]));
    const runs = db.chore_runs.filter(r => {
      if (r.status === 'rejected') return false;
      if ((r.started_at || '').slice(0, 10) !== today) return false;
      if (childIdParam && r.child_id !== childIdParam) return false;
      return true;
    }).map(r => {
      const rc = { ...r, child: cm[r.child_id] || {}, chore: chm[r.chore_id] || {} };
      const allocated = (chm[r.chore_id] || {}).duration_minutes || 30;
      let actualMins = null;
      if (r.finished_at && r.started_at) {
        actualMins = Math.max(1, Math.round((new Date(r.finished_at) - new Date(r.started_at)) / 60000));
      }
      rc.actual_minutes    = actualMins;
      rc.allocated_minutes = allocated;
      rc.exceeded = actualMins !== null && actualMins > allocated;
      return rc;
    });
    return runs.sort((a, b) => (a.started_at || '') > (b.started_at || '') ? 1 : -1);
  }
  {
    const m = path.match(/^\/api\/runs\/([^/]+)\/(finish|approve|reject|release)$/);
    if (m && method === 'POST') {
      const [, rid, action] = m;
      const run = db.chore_runs.find(r => r.id === rid);
      if (!run) throw apiError('Not found');

      if (action === 'finish') {
        if (run.status !== 'in_progress') throw apiError('Not in progress');
        run.status = 'waiting_approval';
        run.finished_at = nowStr();
      } else if (action === 'release') {
        if (!['in_progress','waiting_approval'].includes(run.status)) throw apiError('Cannot release');
        run.status = 'rejected';
        run.finished_at = nowStr();
      } else if (action === 'reject') {
        run.status = 'rejected';
      } else if (action === 'approve') {
        run.status   = 'done';
        run.approved = true;
        const ch = db.chores.find(c => c.id === run.chore_id);
        if (ch) {
          let mins = 0;
          if (run.started_at) {
            const end = run.finished_at ? new Date(run.finished_at) : new Date();
            mins = Math.max(1, Math.round((end - new Date(run.started_at)) / 60000));
          }
          const child = db.children.find(c => c.id === run.child_id);
          if (child) {
            const pts = ch.points;
            child.points             = (child.points             || 0) + pts;
            child.weekly_points      = (child.weekly_points      || 0) + pts;
            child.total_points       = (child.total_points       || 0) + pts;
            child.total_chores       = (child.total_chores       || 0) + 1;
            child.total_time_minutes = (child.total_time_minutes || 0) + mins;
            child.weekly_chores      = (child.weekly_chores      || 0) + 1;
            db.points_history.push({
              id: genId(), child_id: run.child_id,
              points: pts, reason: `מטלה: ${ch.title}`, date: nowStr(), minutes: mins,
            });
          }
        }
      }
      saveDB(db);
      return { ...run };
    }
  }

  /* ── stats ── */
  if (method === 'GET' && path === '/api/stats') {
    return db.children.map(raw => {
      const c = migrateChild({ ...raw });
      const manualDelta = (db.points_history || []).filter(h =>
        h.child_id === c.id && /ידנ|בונוס|קיזוז/.test(h.reason || '')
      ).reduce((s, h) => s + h.points, 0);
      return {
        id: c.id, name: c.name, avatar: c.avatar || '⭐', color: c.color || '#FF8C42',
        photo: c.photo,
        points_current: c.points || 0, total_points: c.total_points || 0,
        total_chores: c.total_chores || 0, weekly_points: c.weekly_points || 0,
        weekly_chores: c.weekly_chores || 0, manual_delta: manualDelta,
      };
    });
  }
  {
    const m = path.match(/^\/api\/points-history\/([^/]+)$/);
    if (m && method === 'GET') {
      const hist = (db.points_history || []).filter(h => h.child_id === m[1]);
      return [...hist].reverse().slice(0, 50);
    }
  }

  /* ── rewards ── */
  if (method === 'GET' && path === '/api/rewards') {
    return db.rewards.map(migrateReward);
  }
  if (method === 'POST' && path === '/api/rewards') {
    const nr = { id: genId(), ...body, available: true };
    db.rewards.push(nr);
    saveDB(db);
    return nr;
  }
  {
    const m = path.match(/^\/api\/rewards\/([^/]+)\/toggle$/);
    if (m && method === 'POST') {
      const rew = db.rewards.find(r => r.id === m[1]);
      if (!rew) throw apiError('Not found');
      rew.available = !rew.available;
      saveDB(db);
      return { id: m[1], available: rew.available };
    }
  }
  {
    const m = path.match(/^\/api\/rewards\/([^/]+)\/claim$/);
    if (m && method === 'POST') {
      const rid = m[1];
      const { child_id } = body;
      const rew   = db.rewards.map(migrateReward).find(r => r.id === rid);
      const child = db.children.map(migrateChild).find(c => c.id === child_id);
      if (!rew)   throw apiError('Not found');
      if (!child) throw apiError('Not found');
      if (!childEligibleForReward(child, rew)) throw apiError('פרס זה אינו מיועד לך');
      if (child.points < rew.points_cost) throw apiError('Not enough points');
      if (rew.max_claims > 0) {
        const approved = db.reward_claims.filter(c => c.reward_id === rid && c.status === 'approved').length;
        if (approved >= rew.max_claims) throw apiError(`הפרס הגיע למגבלת המימוש (${rew.max_claims})`);
      }
      const raw = db.children.find(c => c.id === child_id);
      if (raw) raw.points = (raw.points || 0) - rew.points_cost;
      const claim = { id: genId(), reward_id: rid, child_id, status: 'pending', claimed_at: nowStr() };
      db.reward_claims.push(claim);
      db.points_history.push({ id: genId(), child_id, points: -rew.points_cost, reason: `פרס: ${rew.title}`, date: nowStr() });
      saveDB(db);
      return claim;
    }
  }
  if (method === 'GET' && path === '/api/rewards/claims/all') {
    const cm = Object.fromEntries(db.children.map(c => [c.id, migrateChild(c)]));
    const rm = Object.fromEntries(db.rewards.map(r => [r.id, migrateReward(r)]));
    return db.reward_claims.map(c => ({ ...c, child: cm[c.child_id] || {}, reward: rm[c.reward_id] || {} }));
  }
  if (method === 'GET' && path === '/api/rewards/claims/pending') {
    const pending = db.reward_claims.filter(c => c.status === 'pending');
    const cm = Object.fromEntries(db.children.map(c => [c.id, migrateChild(c)]));
    const rm = Object.fromEntries(db.rewards.map(r => [r.id, migrateReward(r)]));
    return pending.map(c => ({ ...c, child: cm[c.child_id] || {}, reward: rm[c.reward_id] || {} }));
  }
  {
    const m = path.match(/^\/api\/rewards\/claims\/([^/]+)\/(approve|cancel)$/);
    if (m && method === 'POST') {
      const [, cid, action] = m;
      const claim = db.reward_claims.find(c => c.id === cid);
      if (!claim) throw apiError('Not found');
      if (action === 'approve') {
        claim.status = 'approved';
      } else if (action === 'cancel' && claim.status === 'pending') {
        const rew = db.rewards.map(migrateReward).find(r => r.id === claim.reward_id);
        const raw = db.children.find(c => c.id === claim.child_id);
        if (rew && raw) {
          raw.points = (raw.points || 0) + rew.points_cost;
          db.points_history.push({ id: genId(), child_id: claim.child_id, points: rew.points_cost, reason: `ביטול פרס: ${rew.title}`, date: nowStr() });
        }
        claim.status = 'cancelled';
      }
      saveDB(db);
      return { ...claim };
    }
  }
  {
    const m = path.match(/^\/api\/rewards\/([^/]+)$/);
    if (m && method === 'PUT') {
      const rew = db.rewards.find(r => r.id === m[1]);
      if (!rew) throw apiError('Not found');
      const available = rew.available;
      Object.assign(rew, body);
      rew.available = available;
      saveDB(db);
      return { ...rew };
    }
    if (m && method === 'DELETE') {
      db.rewards = db.rewards.filter(r => r.id !== m[1]);
      saveDB(db);
      return { ok: true };
    }
  }

  /* ── leaderboard ── */
  if (method === 'GET' && path === '/api/leaderboard') {
    maybeReset(db);
    return db.children.map(migrateChild)
      .filter(c => (c.weekly_points || 0) > 0)
      .sort((a, b) => (b.weekly_points || 0) - (a.weekly_points || 0));
  }

  /* ── auth ── */
  if (method === 'POST' && path === '/api/auth/verify') {
    if (body.password === db.settings.parent_password) return { ok: true };
    throw apiError('Wrong password');
  }
  if (method === 'POST' && path === '/api/auth/change-password') {
    if (body.old_password !== db.settings.parent_password) throw apiError('Wrong password');
    db.settings.parent_password = body.new_password;
    saveDB(db);
    return { ok: true };
  }

  /* ── export / import ── */
  if (method === 'GET' && path === '/api/export') {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'kids-chores-backup.json'; a.click();
    URL.revokeObjectURL(url);
    return {};
  }
  if (method === 'POST' && path === '/api/import') {
    for (const key of ['children','chores','rewards']) {
      if (!body[key]) throw apiError(`Missing: ${key}`);
    }
    const current = loadDB();
    body.settings       = { ...current.settings, ...(body.settings || {}) };
    body.chore_runs     = body.chore_runs     || [];
    body.reward_claims  = body.reward_claims  || [];
    body.points_history = body.points_history || [];
    body.mishna_tasks   = body.mishna_tasks   || [];
    body.mishna_items   = body.mishna_items   || [];
    body.children = body.children.map(migrateChild);
    body.chores   = body.chores.map(migrateChore);
    body.rewards  = body.rewards.map(migrateReward);
    saveDB(body);
    return { ok: true };
  }

  /* ── mishna ── */
  if (method === 'GET' && path === '/api/mishna/tasks') {
    const cm = Object.fromEntries(db.children.map(c => [c.id, migrateChild(c)]));
    return db.mishna_tasks.map(t => ({ ...t, child: cm[t.child_id] || {} }));
  }
  if (method === 'POST' && path === '/api/mishna/tasks') {
    const task = { id: genId(), child_id: body.child_id, title: body.title || 'לימוד משניות בעל פה', points_per_mishna: body.points_per_mishna || 10, created_at: nowStr() };
    db.mishna_tasks.push(task);
    saveDB(db);
    return task;
  }
  {
    const m = path.match(/^\/api\/mishna\/tasks\/for-child\/([^/]+)$/);
    if (m && method === 'GET') {
      return db.mishna_tasks.filter(t => t.child_id === m[1]);
    }
  }
  {
    const m = path.match(/^\/api\/mishna\/tasks\/([^/]+)$/);
    if (m && method === 'DELETE') {
      db.mishna_tasks = db.mishna_tasks.filter(t => t.id !== m[1]);
      saveDB(db);
      return { ok: true };
    }
  }
  {
    const m = path.match(/^\/api\/mishna\/items\/for-child\/([^/]+)$/);
    if (m && method === 'GET') {
      const tm = Object.fromEntries(db.mishna_tasks.map(t => [t.id, t]));
      return db.mishna_items.filter(i => i.child_id === m[1]).map(i => ({ ...i, task: tm[i.task_id] || {} }));
    }
  }
  if (method === 'GET' && path === '/api/mishna/items/pending') {
    const cm = Object.fromEntries(db.children.map(c => [c.id, migrateChild(c)]));
    const tm = Object.fromEntries(db.mishna_tasks.map(t => [t.id, t]));
    return db.mishna_items.filter(i => i.status === 'child_done')
      .map(i => ({ ...i, child: cm[i.child_id] || {}, task: tm[i.task_id] || {} }));
  }
  if (method === 'POST' && path === '/api/mishna/items/claim') {
    const task = db.mishna_tasks.find(t => t.id === body.task_id);
    if (!task) throw apiError('Task not found');
    const taken = new Set(
      db.mishna_items.filter(i => i.child_id === task.child_id)
        .map(i => `${i.seder}|${i.masechet}|${i.perek_num}|${i.mishna_num}`)
    );
    const created = [];
    for (const num of body.mishna_nums) {
      const key = `${body.seder}|${body.masechet}|${body.perek_num}|${num}`;
      if (taken.has(key)) continue;
      const item = {
        id: genId(), task_id: body.task_id, child_id: task.child_id,
        seder: body.seder, masechet: body.masechet, perek_num: body.perek_num, mishna_num: num,
        status: 'claimed', claimed_at: nowStr(), child_done_at: null, reviewed_at: null,
      };
      db.mishna_items.push(item);
      created.push(item);
      taken.add(key);
    }
    saveDB(db);
    return created;
  }
  {
    const m = path.match(/^\/api\/mishna\/items\/([^/]+)\/(done|approve|needs-review)$/);
    if (m && method === 'POST') {
      const [, iid, action] = m;
      const item = db.mishna_items.find(i => i.id === iid);
      if (!item) throw apiError('Not found or wrong status');
      if (action === 'done') {
        if (!['claimed','needs_review'].includes(item.status)) throw apiError('Not found or wrong status');
        item.status = 'child_done';
        item.child_done_at = nowStr();
      } else if (action === 'approve') {
        if (item.status !== 'child_done') throw apiError('Not found or wrong status');
        item.status = 'parent_approved';
        item.reviewed_at = nowStr();
        const task = db.mishna_tasks.find(t => t.id === item.task_id);
        const pts  = task ? task.points_per_mishna : 10;
        const child = db.children.find(c => c.id === item.child_id);
        if (child) {
          child.points        = (child.points        || 0) + pts;
          child.weekly_points = (child.weekly_points || 0) + pts;
          child.total_points  = (child.total_points  || 0) + pts;
          const label = `משנה: ${item.masechet} פ"${heNum(item.perek_num)} מ"${heNum(item.mishna_num)}`;
          db.points_history.push({ id: genId(), child_id: item.child_id, points: pts, reason: label, date: nowStr() });
        }
      } else if (action === 'needs-review') {
        if (item.status !== 'child_done') throw apiError('Not found or wrong status');
        item.status = 'needs_review';
        item.reviewed_at = nowStr();
      }
      saveDB(db);
      return { ...item };
    }
  }
  {
    const m = path.match(/^\/api\/mishna\/items\/([^/]+)$/);
    if (m && method === 'DELETE') {
      db.mishna_items = db.mishna_items.filter(i => i.id !== m[1]);
      saveDB(db);
      return { ok: true };
    }
  }

  throw apiError(`Unknown route: ${method} ${path}`);
}

/* ── Screen / Modal helpers (identical to PC) ── */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('s-' + id).classList.add('active');
}
function openM(id)  { document.getElementById(id).classList.add('show'); }
function closeM(id) { document.getElementById(id).classList.remove('show'); }
document.querySelectorAll('.overlay').forEach(o =>
  o.addEventListener('click', e => { if (e.target === o) o.classList.remove('show'); })
);

/* ── Avatar HTML ── */
function avatarHtml(entity, emojiClass = '') {
  if (entity && entity.photo)
    return `<img src="${entity.photo}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
  const cls = emojiClass ? ` class="${emojiClass}"` : '';
  return `<span${cls}>${entity?.avatar || '⭐'}</span>`;
}

/* ── Toast ── */
function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.getElementById('toast-box').appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

/* ── Time formatting ── */
function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

/* ── Eligibility (used by shared modules) ── */
function isChildEligibleForReward(child, rew) {
  const allowed = rew.allowed_child_ids || [];
  if (allowed.length) return allowed.includes(child.id);
  const gf = rew.gender_filter || 'all';
  if (gf === 'boys')  return child.gender === 'boy';
  if (gf === 'girls') return child.gender === 'girl';
  return true;
}
