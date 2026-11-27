/* CodeArena - designed and developed by Philopateer Baher Fayez */
const express = require('express');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const seed = require('./seed');

const JUDGE0_URL = process.env.JUDGE0_URL || 'https://judge0-ce.p.rapidapi.com';
const JUDGE0_KEY = process.env.JUDGE0_KEY || '';
const JUDGE0_HOST = process.env.JUDGE0_HOST || 'judge0-ce.p.rapidapi.com';
const PTS = { easy: 10, intermediate: 15, hard: 20, extreme: 30 };

const db = new DatabaseSync('data.db');
db.exec(`
create table if not exists users(id integer primary key, name text unique, salt text, hash text, role text default 'student');
create table if not exists sessions(token text primary key, user_id integer);
create table if not exists topics(id text primary key, grp text, name text, covered integer default 0, pos integer);
create table if not exists problems(id integer primary key, title text, level text, statement text, input_fmt text, output_fmt text, constraints text, sample_in text, sample_out text, tests text, topics text, time_limit real default 2, mem_limit integer default 256, override text default 'auto');
create table if not exists groups(id integer primary key, name text, code text unique);
create table if not exists group_members(group_id integer, user_id integer, primary key(group_id, user_id));
create table if not exists submissions(id integer primary key, user_id integer, problem_id integer, verdict text, code text, created text default current_timestamp);
`);
if (!db.prepare('select 1 from topics').get()) {
  let pos = 0;
  seed.topics.forEach(([g, list]) => list.forEach(([id, name]) => db.prepare('insert into topics(id,grp,name,pos) values(?,?,?,?)').run(id, g, name, pos++)));
  seed.problems.forEach(p => db.prepare('insert into problems(title,level,statement,input_fmt,output_fmt,constraints,sample_in,sample_out,tests,topics) values(?,?,?,?,?,?,?,?,?,?)')
    .run(p.title, p.level, p.statement, '', '', '', p.si, p.so, JSON.stringify(p.tests), JSON.stringify(p.topics)));
}

['description text', 'owner_id integer', 'is_public integer default 0'].forEach(c => { try { db.exec('alter table groups add column ' + c); } catch (e) {} });
db.exec('update groups set owner_id=(select user_id from group_members where group_id=groups.id limit 1) where owner_id is null');

['avatar text', 'bio text', 'coins_spent integer default 0'].forEach(c => { try { db.exec('alter table users add column ' + c); } catch (e) {} });
db.exec('create table if not exists user_achievements(user_id integer, akey text, earned_at text default current_timestamp, primary key(user_id, akey))');

db.exec(`create table if not exists competitions(id integer primary key, name text, description text, start_at text, end_at text, group_id integer, created_by integer, problem_ids text);
create table if not exists competition_participants(comp_id integer, user_id integer, primary key(comp_id, user_id));`);

db.exec(`create table if not exists achievements(akey text primary key, name text, description text, icon text, coins integer, kind text, target integer, hidden integer default 0);
create table if not exists store_items(id integer primary key, name text, description text, icon text, price integer, stock integer, ends_at text, active integer default 1);
create table if not exists purchases(id integer primary key, user_id integer, item_id integer, serial integer, price integer, created text default current_timestamp);`);
try { db.exec('alter table user_achievements add column coins integer'); } catch (e) {}
['avatar text', 'bio text', 'coins_spent integer default 0', 'eq_avatar integer', 'eq_title integer', 'eq_frame integer'].forEach(c => { try { db.exec('alter table users add column ' + c); } catch (e) {} });
['kind text default \'collectible\'', 'image text', 'style text', 'tag text'].forEach(c => { try { db.exec('alter table store_items add column ' + c); } catch (e) {} });
try { db.exec("alter table achievements add column rarity text default 'common'"); } catch (e) {}
db.exec('create table if not exists meta(k text primary key, v text)');
if (!db.prepare("select 1 from meta where k='ach_v2'").get()) {
  db.exec("delete from achievements where akey in ('first_solve','solved_5','solved_10','solved_25','points_100','points_250','easy_3','inter_3','hard_3','extreme','extreme_3','team_player','competitor','sub_25','perfectionist','veteran','collector')");
  [
    ['first_solve', 'First Steps', 'Solve your first question', '👣', 5, 'solved', 1, 'common'],
    ['solved_5', 'Getting Serious', 'Solve 5 questions', '🧩', 10, 'solved', 5, 'common'],
    ['solved_10', 'Warming Up', 'Solve 10 questions', '♨️', 10, 'solved', 10, 'common'],
    ['solved_25', 'Dedicated Learner', 'Solve 25 questions', '📚', 15, 'solved', 25, 'uncommon'],
    ['solved_50', 'Rising Programmer', 'Solve 50 questions', '🚀', 25, 'solved', 50, 'rare'],
    ['solved_100', 'Code Addict', 'Solve 100 questions', '💊', 30, 'solved', 100, 'epic'],
    ['easy_10', 'Easy Does It', 'Solve 10 Easy questions', '🟢', 15, 'level_easy', 10, 'uncommon'],
    ['inter_10', 'Thinker', 'Solve 10 Intermediate questions', '🤔', 20, 'level_intermediate', 10, 'uncommon'],
    ['hard_10', 'Problem Crusher', 'Solve 10 Hard questions', '🔨', 30, 'level_hard', 10, 'rare'],
    ['extreme_10', 'Insane Mind', 'Solve 10 Extreme questions', '🧠', 50, 'level_extreme', 10, 'epic'],
    ['extreme', 'Fearless', 'Solve your first Extreme question', '🦁', 20, 'level_extreme', 1, 'rare'],
    ['master_all', 'Master of All', 'Solve at least 5 questions from every difficulty', '🎓', 25, 'every_level', 5, 'epic'],
    ['streak_2', 'Consistent', 'Solve questions 2 days in a row', '📅', 5, 'streak', 2, 'common'],
    ['streak_3', 'On Fire', 'Maintain a 3-day streak', '🔥', 5, 'streak', 3, 'uncommon'],
    ['streak_7', 'Unstoppable', 'Maintain a 7-day streak', '⚡', 10, 'streak', 7, 'rare'],
    ['streak_14', 'Dedicated Soul', 'Maintain a 14-day streak', '💎', 10, 'streak', 14, 'epic'],
    ['streak_30', 'Legendary Streak', 'Maintain a 30-day streak', '🌋', 15, 'streak', 30, 'legendary'],
    ['first_try_1', 'First Try!', 'Solve a question on your first submission', '🎯', 5, 'first_try', 1, 'common'],
    ['perfectionist', 'Perfectionist', 'Solve 5 questions on the first attempt', '✅', 10, 'first_try', 5, 'uncommon'],
    ['first_try_10', 'Flawless', 'Solve 10 questions on the first attempt', '💠', 10, 'first_try', 10, 'rare'],
    ['loop_master', 'Loop Master', 'Solve 20 loop-related questions', '🔁', 20, 'topic_loops', 20, 'rare'],
    ['logic_master', 'Logic Master', 'Solve 20 condition-related questions', '🔀', 10, 'topic_conditions', 20, 'rare'],
    ['math_wizard', 'Math Wizard', 'Solve 20 mathematical questions', '🧙', 10, 'topic_math', 20, 'rare'],
    ['bug_hunter', 'Bug Hunter', 'Successfully solve a question after receiving a failed verdict', '🐞', 5, 'fail_then_solve', 1, 'common'],
    ['first_comp', 'First Competition', 'Participate in your first competition', '🏁', 20, 'competitions', 1, 'common'],
    ['comp_bronze', 'Bronze Competitor', 'Finish in the top 50% of a competition', '🥉', 10, 'comp_top50', 1, 'uncommon'],
    ['comp_silver', 'Silver Competitor', 'Finish in the top 10', '🥈', 20, 'comp_top10', 1, 'rare'],
    ['comp_gold', 'Gold Competitor', 'Finish in the top 3', '🥇', 30, 'comp_top3', 1, 'epic'],
    ['comp_champion', 'Champion', 'Finish 1st in a competition', '🏆', 50, 'comp_wins', 1, 'epic'],
    ['comp_legend', 'Tournament Legend', 'Win 5 competitions', '👑', 100, 'comp_wins', 5, 'legendary'],
    ['night_owl', 'Night Owl', 'Solve a question between 12 AM and 4 AM', '🦉', 10, 'night', 1, 'secret'],
    ['early_bird', 'Early Bird', 'Solve a question between 5 AM and 7 AM', '🐦', 10, 'early', 1, 'secret'],
    ['comeback', 'The Comeback', 'Solve a question after 10 consecutive failed submissions', '💪', 10, 'max_fails', 10, 'secret'],
    ['extreme_day', 'Extreme Addiction', 'Solve 5 Extreme questions in one day', '☠️', 15, 'extreme_day', 5, 'secret'],
    ['untouchable', 'Untouchable', 'Reach the top 1 of the global leaderboard', '🛡️', 20, 'global_top1', 1, 'secret']
  ].forEach(a => db.prepare('insert or replace into achievements(akey,name,description,icon,coins,kind,target,hidden,rarity) values(?,?,?,?,?,?,?,?,?)').run(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7] === 'secret' ? 1 : 0, a[7]));
  db.exec("insert into meta values('ach_v2','1')");
}
db.exec('update user_achievements set coins=(select coins from achievements a where a.akey=user_achievements.akey) where coins is null');

['bg text', 'card text', 'accent text'].forEach(c => { try { db.exec('alter table store_items add column ' + c); } catch (e) {} });
try { db.exec('alter table users add column eq_theme integer'); } catch (e) {}
try { db.exec('alter table competitions add column team_size integer default 1'); } catch (e) {}
db.exec(`create table if not exists friendships(a integer, b integer, status text, created text default current_timestamp, primary key(a, b));
create table if not exists competition_teams(id integer primary key, comp_id integer, name text, code text, captain_id integer);
create table if not exists team_members(team_id integer, comp_id integer, user_id integer, primary key(comp_id, user_id));`);

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(express.static('public'));

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const str = (v, n) => String(v || '').slice(0, n);
const covered = () => new Set(db.prepare('select id from topics where covered=1').all().map(r => r.id));
const visible = (p, cov) => p.override === 'show' || (p.override === 'auto' && JSON.parse(p.topics).every(t => cov.has(t)));
const testsText = a => a.map(x => x[0] + '\n---\n' + x[1]).join('\n===\n');
function parseTests(t) {
  return String(t || '').split(/\r?\n===\r?\n/).map(b => {
    const m = b.match(/\r?\n---\r?\n/); if (!m) return null;
    return [b.slice(0, m.index), b.slice(m.index + m[0].length)];
  }).filter(Boolean);
}

function auth(req, res, next) {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  const row = db.prepare('select u.id,u.name,u.role from sessions s join users u on u.id=s.user_id where s.token=?').get(t);
  if (!row) return res.status(401).json({ error: 'Please log in' });
  req.uid = row.id; req.role = row.role; req.uname = row.name; next();
}
const admin = (req, res, next) => req.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only' });
function session(uid) {
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('insert into sessions values(?,?)').run(token, uid); return token;
}

app.post('/api/signup', (req, res) => {
  const name = str(req.body.name, 30).trim(), pw = str(req.body.password, 100);
  if (name.length < 2 || pw.length < 4) return res.status(400).json({ error: 'Name 2+ chars, password 4+ chars' });
  if (db.prepare('select 1 from users where name=?').get(name)) return res.status(400).json({ error: 'Name taken' });
  const role = db.prepare('select count(*) c from users').get().c === 0 ? 'admin' : 'student';
  const salt = crypto.randomBytes(8).toString('hex');
  const id = db.prepare('insert into users(name,salt,hash,role) values(?,?,?,?)').run(name, salt, hash(pw, salt), role).lastInsertRowid;
  res.json({ token: session(id) });
});
app.post('/api/login', (req, res) => {
  const u = db.prepare('select * from users where name=?').get(str(req.body.name, 30).trim());
  if (!u || hash(str(req.body.password, 100), u.salt) !== u.hash) return res.status(400).json({ error: 'Wrong name or password' });
  res.json({ token: session(u.id) });
});
app.get('/api/me', auth, (req, res) => res.json({ name: req.uname, role: req.role, avatar: look(req.uid).avatar, id: req.uid, theme: themeOf(req.uid), owner: req.uid === ownerId() }));

// Curriculum
app.get('/api/topics', auth, (req, res) => res.json(db.prepare('select * from topics order by pos').all()));
app.post('/api/admin/topics', auth, admin, (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [req.body.id];
  ids.forEach(id => db.prepare('update topics set covered=? where id=?').run(req.body.covered ? 1 : 0, str(id, 40)));
  res.json({ ok: true });
});

// Problems
app.get('/api/problems', auth, (req, res) => {
  const cov = covered();
  const solved = new Set(db.prepare("select distinct problem_id p from submissions where user_id=? and verdict='Accepted'").all(req.uid).map(r => r.p));
  const list = db.prepare('select id,title,level,topics,override from problems order by id').all()
    .map(p => ({ id: p.id, title: p.title, level: p.level, points: PTS[p.level], solved: solved.has(p.id), visible: visible(p, cov), override: p.override }));
  res.json(req.role === 'admin' ? list : list.filter(p => p.visible));
});
app.get('/api/problems/:id', auth, (req, res) => {
  const p = db.prepare('select * from problems where id=?').get(Number(req.params.id));
  if (!p || (req.role !== 'admin' && !visible(p, covered()) && !compAccess(req.uid, p.id))) return res.status(404).json({ error: 'Not available' });
  const out = { id: p.id, title: p.title, level: p.level, points: PTS[p.level], statement: p.statement, input_fmt: p.input_fmt, output_fmt: p.output_fmt, constraints: p.constraints, sample_in: p.sample_in, sample_out: p.sample_out };
  if (req.role === 'admin') Object.assign(out, { tests: testsText(JSON.parse(p.tests)), topics: JSON.parse(p.topics), time_limit: p.time_limit, mem_limit: p.mem_limit, override: p.override });
  res.json(out);
});
app.post('/api/admin/problems', auth, admin, (req, res) => {
  const b = req.body, tests = parseTests(b.tests);
  if (!str(b.title, 120).trim() || !PTS[b.level]) return res.status(400).json({ error: 'Title and level are required' });
  if (!tests.length) return res.status(400).json({ error: 'Add at least one hidden test (see the format hint)' });
  const topics = (Array.isArray(b.topics) ? b.topics : []).map(t => str(t, 40));
  const f = [str(b.title, 120), b.level, str(b.statement, 5000), str(b.input_fmt, 1000), str(b.output_fmt, 1000), str(b.constraints, 1000), str(b.sample_in, 1000), str(b.sample_out, 1000), JSON.stringify(tests), JSON.stringify(topics), Number(b.time_limit) || 2, Number(b.mem_limit) || 256, ['auto', 'show', 'hide'].includes(b.override) ? b.override : 'auto'];
  if (b.id) db.prepare('update problems set title=?,level=?,statement=?,input_fmt=?,output_fmt=?,constraints=?,sample_in=?,sample_out=?,tests=?,topics=?,time_limit=?,mem_limit=?,override=? where id=?').run(...f, Number(b.id));
  else db.prepare('insert into problems(title,level,statement,input_fmt,output_fmt,constraints,sample_in,sample_out,tests,topics,time_limit,mem_limit,override) values(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...f);
  res.json({ ok: true });
});
// Bulk import: JSON array of questions (see the template download in the Questions tab).
app.post('/api/admin/import', auth, admin, (req, res) => {
  const list = req.body.questions;
  if (!Array.isArray(list) || !list.length) return res.status(400).json({ error: 'No questions found in that file' });
  const known = new Set(db.prepare('select id from topics').all().map(t => t.id));
  const titles = new Set(db.prepare('select title from problems').all().map(p => p.title.toLowerCase()));
  let added = 0, skipped = 0; const errors = [];
  list.forEach((q, i) => {
    const label = `#${i + 1} ${str(q && q.title, 60)}`;
    try {
      const title = str(q.title, 120).trim(), level = String(q.level || '').toLowerCase();
      if (!title || !PTS[level]) throw new Error('needs a title and a level (easy, intermediate, hard, extreme)');
      const tests = (Array.isArray(q.tests) ? q.tests : []).filter(t => t && t.input !== undefined && t.output !== undefined).map(t => [String(t.input), String(t.output)]);
      if (!tests.length) throw new Error('needs at least one test with "input" and "output"');
      if (titles.has(title.toLowerCase())) { skipped++; return; }
      const topics = (Array.isArray(q.topics) ? q.topics : []).map(t => String(t));
      const bad = topics.filter(t => !known.has(t));
      if (bad.length) throw new Error('unknown topic id(s): ' + bad.join(', '));
      const av = ['auto', 'show', 'hide'].includes(q.availability) ? q.availability : 'auto';
      db.prepare('insert into problems(title,level,statement,input_fmt,output_fmt,constraints,sample_in,sample_out,tests,topics,time_limit,mem_limit,override) values(?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(title, level, str(q.description || q.statement, 5000), str(q.input_format, 1000), str(q.output_format, 1000), str(q.constraints, 1000), str(q.sample_input, 1000), str(q.sample_output, 1000), JSON.stringify(tests), JSON.stringify(topics), Number(q.time_limit) || 2, Number(q.memory_limit) || 256, av);
      titles.add(title.toLowerCase()); added++;
    } catch (e) { errors.push(label + ': ' + e.message); }
  });
  res.json({ added, skipped, errors });
});
app.post('/api/admin/problems/:id/delete', auth, admin, (req, res) => {
  db.prepare('delete from problems where id=?').run(Number(req.params.id));
  db.prepare('delete from submissions where problem_id=?').run(Number(req.params.id)); res.json({ ok: true });
});

// Judging
async function runJudge0(code, stdin, expected, p) {
  const headers = { 'Content-Type': 'application/json' };
  if (JUDGE0_KEY) { headers['X-RapidAPI-Key'] = JUDGE0_KEY; headers['X-RapidAPI-Host'] = JUDGE0_HOST; }
  if (process.env.JUDGE0_TOKEN) headers['X-Auth-Token'] = process.env.JUDGE0_TOKEN;
  let r;
  try {
    r = await fetch(`${JUDGE0_URL}/submissions?base64_encoded=false&wait=true`, {
      method: 'POST', headers, signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ source_code: code, language_id: 54, stdin, expected_output: expected == null ? undefined : expected, cpu_time_limit: p.time_limit, memory_limit: p.mem_limit * 1000 })
    });
  } catch (e) { throw new Error('cannot reach the judge at ' + JUDGE0_URL); }
  if (r.status === 429) throw new Error('the judge limit has been reached. Try again later');
  if (r.status === 401 || r.status === 403) throw new Error('the judge key is missing or not subscribed (admin: check JUDGE0_KEY)');
  if (!r.ok) throw new Error('the judge returned error ' + r.status);
  const out = await r.json();
  if (out.status && (out.status.id === 13 || out.status.id === 14)) throw new Error('the judge server has an internal error (admin: see README, Judge0 needs cgroup v1)');
  return out;
}
// ---------- Code runner: one shape for every provider ----------
const OC_KEY = process.env.ONLINECOMPILER_API_KEY || '';
const OC_COMPILER = process.env.ONLINECOMPILER_COMPILER || 'g++-15';
const PROVIDER = process.env.JUDGE_PROVIDER || ((process.env.JUDGE0_URL || JUDGE0_KEY) && !OC_KEY ? 'judge0' : 'onlinecompiler');
async function runOC(code, stdin, p) {
  if (!OC_KEY) throw new Error('no code runner is configured (admin: set ONLINECOMPILER_API_KEY)');
  const body = JSON.stringify({ compiler: OC_COMPILER, code, input: stdin, time_limit: Math.min(30, p.time_limit || 2), memory_limit: Math.max(16, Math.min(512, p.mem_limit || 256)) });
  const call = key => fetch('https://api.onlinecompiler.io/api/run-code-sync/', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: key }, body, signal: AbortSignal.timeout(45000) });
  let r;
  try { r = await call('Bearer ' + OC_KEY); if (r.status === 401) r = await call(OC_KEY); } catch (e) { throw new Error('cannot reach onlinecompiler.io'); }
  if (r.status === 429) throw new Error('the code runner is busy or its limit was reached. Try again in a moment');
  if (r.status === 401 || r.status === 403) throw new Error('the onlinecompiler.io key is invalid or disabled (admin: check ONLINECOMPILER_API_KEY)');
  if (!r.ok) throw new Error('onlinecompiler.io returned error ' + r.status);
  const o = await r.json(), st = String(o.status || '').toLowerCase(), ec = o.exit_code == null ? null : Number(o.exit_code), err = String(o.error || '');
  let kind = 'ok';
  if (st.includes('compil')) kind = 'compile';
  else if (ec === 124 || st.includes('time')) kind = 'tle';
  else if (ec === 137 || st.includes('memory')) kind = 'mle';
  else if ((ec !== null && ec !== 0) || (st && !['success', 'ok', 'accepted', 'finished', 'completed'].includes(st))) kind = /error:|undefined reference|ld returned/.test(err) && !o.output ? 'compile' : 'runtime';
  return { kind, stdout: String(o.output || ''), stderr: kind === 'compile' ? '' : err, compile: kind === 'compile' ? err : '', time: o.time };
}
async function run(code, stdin, expected, p) {
  if (PROVIDER !== 'judge0') return runOC(code, stdin, p);
  const o = await runJudge0(code, stdin, null, p), id = o.status.id;
  return { kind: id === 3 ? 'ok' : id === 5 ? 'tle' : id === 6 ? 'compile' : 'runtime', stdout: o.stdout || '', stderr: o.stderr || '', compile: o.compile_output || '', time: o.time };
}
const KIND_TEXT = { ok: 'Ran successfully', compile: 'Compilation Error', tle: 'Time Limit Exceeded', mle: 'Memory Limit Exceeded', runtime: 'Runtime Error' };

// Output is compared by the site (not Judge0): trailing spaces on a line and trailing blank lines are ignored.
const norm = t => String(t || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');
app.post('/api/submit', auth, async (req, res) => {
  const p = db.prepare('select * from problems where id=?').get(Number(req.body.problem_id)), code = str(req.body.code, 100000);
  if (!p || !code.trim() || (req.role !== 'admin' && !visible(p, covered()) && !compAccess(req.uid, p.id))) return res.status(400).json({ error: 'Cannot submit to this problem' });
  const tests = JSON.parse(p.tests); let verdict = 'Accepted', detail = '';
  try {
    const judge = (o, i) => {
      if (o.kind !== 'ok') return { verdict: KIND_TEXT[o.kind], detail: o.kind === 'compile' ? o.compile : `Failed on test ${i + 1} of ${tests.length}` + (o.stderr ? '\n' + o.stderr : '') };
      if (norm(o.stdout) !== norm(tests[i][1])) return { verdict: 'Wrong Answer', detail: `Failed on test ${i + 1} of ${tests.length}` };
      return null;
    };
    let bad = judge(await run(code, tests[0][0], null, p), 0);   // the first test runs alone, so a compile error stops early
    for (let k = 1; k < tests.length && !bad; k += 3) {          // the rest run 3 at a time
      const part = await Promise.all(tests.slice(k, k + 3).map(t => run(code, t[0], null, p)));
      for (let j = 0; j < part.length && !bad; j++) bad = judge(part[j], k + j);
    }
    if (bad) { verdict = bad.verdict; detail = bad.detail; }
  } catch (e) { return res.status(502).json({ error: 'Judge unavailable: ' + e.message }); }
  const had = new Set(db.prepare('select akey from user_achievements where user_id=?').all(req.uid).map(r => r.akey));
  db.prepare('insert into submissions(user_id,problem_id,verdict,code) values(?,?,?,?)').run(req.uid, p.id, verdict, code);
  const unlocked = verdict === 'Accepted' ? achievements(req.uid).list.filter(a => a.earned && !had.has(a.key)) : [];
  res.json({ verdict, detail, unlocked });
});
app.get('/api/submissions', auth, (req, res) => {
  res.json(db.prepare('select s.id,s.verdict,s.created,p.title,p.level from submissions s join problems p on p.id=s.problem_id where s.user_id=? order by s.id desc limit 50').all(req.uid));
});

// ---------- Scores ----------
// Each solved problem counts once, worth its level's points.
function stats() {
  const m = {};
  db.prepare("select s.user_id u, p.level l from (select distinct user_id, problem_id from submissions where verdict='Accepted') s join problems p on p.id=s.problem_id").all()
    .forEach(r => { const x = m[r.u] || (m[r.u] = { score: 0, solved: 0 }); x.score += PTS[r.l]; x.solved++; });
  return m;
}
const sc = (m, id) => m[id] || { score: 0, solved: 0 };

// ---------- Achievements (data-driven; the points they give are spent in the store) ----------
const TZ = process.env.TZ_NAME || 'Africa/Cairo';   // days (streaks) and hours (Night Owl) use this time zone
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' });
const TOPIC_GROUPS = { topic_loops: ['for', 'while', 'dowhile', 'nestedloop'], topic_conditions: ['if', 'ifelse', 'nested', 'switch', 'logic'], topic_math: ['arith', 'mod'] };
const epochDay = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5);
function metrics(uid) {
  const q = (sql, ...a) => db.prepare(sql).get(...a).c, st = stats(), m = sc(st, uid);
  const firsts = db.prepare("select s.c, p.level, p.topics from (select problem_id p, min(created) c from submissions where user_id=? and verdict='Accepted' group by problem_id) s join problems p on p.id=s.p").all(uid);
  const lv = { easy: 0, intermediate: 0, hard: 0, extreme: 0 }, days = new Set(), perDay = {}, o = { night: 0, early: 0, topic_loops: 0, topic_conditions: 0, topic_math: 0 };
  firsts.forEach(r => {
    const d = new Date(r.c.replace(' ', 'T') + 'Z'), day = dayFmt.format(d), h = Number(hourFmt.format(d)), tp = JSON.parse(r.topics);
    lv[r.level]++; days.add(day);
    if (r.level === 'extreme') perDay[day] = (perDay[day] || 0) + 1;
    if (h < 4) o.night++;
    if (h >= 5 && h < 7) o.early++;
    Object.entries(TOPIC_GROUPS).forEach(([k, g]) => { if (tp.some(t => g.includes(t))) o[k]++; });
  });
  const sorted = [...days].map(epochDay).sort((a, b) => a - b), set = new Set(sorted), today = epochDay(dayFmt.format(new Date()));
  let best = 0, run = 0; sorted.forEach((e, i) => { run = i && e === sorted[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
  let now = 0, c = set.has(today) ? today : set.has(today - 1) ? today - 1 : null;   // a streak stays alive until the end of the next day
  while (c !== null && set.has(c)) { now++; c--; }
  const seen = {}; let firstTry = 0, failThenSolve = 0, maxFails = 0;
  db.prepare('select problem_id p, verdict v from submissions where user_id=? order by id').all(uid).forEach(r => {
    const x = seen[r.p] || (seen[r.p] = { fails: 0, done: false, n: 0 }); x.n++;
    if (x.done) return;
    if (r.v === 'Accepted') { x.done = true; if (x.n === 1) firstTry++; else failThenSolve++; maxFails = Math.max(maxFails, x.fails); } else x.fails++;
  });
  let top50 = 0, top10 = 0, top3 = 0, wins = 0;
  db.prepare('select c.* from competitions c join competition_participants x on x.comp_id=c.id where x.user_id=?').all(uid).filter(k => status(k) === 'ended').forEach(k => {
    const b = compBoard(k), i = b.findIndex(r => r.memberIds.includes(uid)); if (i < 0 || !b[i].score || !b[i].complete) return;
    const r = i + 1; if (r <= Math.ceil(b.filter(x => x.complete).length / 2)) top50++; if (r <= 10) top10++; if (r <= 3) top3++; if (r === 1) wins++;
  });
  return { solved: m.solved, score: m.score, points: m.score, level_easy: lv.easy, level_intermediate: lv.intermediate, level_hard: lv.hard, level_extreme: lv.extreme,
    every_level: Math.min(lv.easy, lv.intermediate, lv.hard, lv.extreme), streak: best, streak_now: now, first_try: firstTry, fail_then_solve: failThenSolve, max_fails: maxFails,
    extreme_day: Math.max(0, ...Object.values(perDay)), ...o, comp_top50: top50, comp_top10: top10, comp_top3: top3, comp_wins: wins,
    global_top1: m.score > 0 && Object.entries(st).every(([id, x]) => Number(id) === uid || x.score < m.score) ? 1 : 0,
    submissions: q('select count(*) c from submissions where user_id=?', uid), accepted: q("select count(*) c from submissions where user_id=? and verdict='Accepted'", uid),
    groups: q('select count(*) c from group_members where user_id=?', uid), competitions: q('select count(*) c from competition_participants where user_id=?', uid),
    purchases: q('select count(*) c from purchases where user_id=?', uid) };
}
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'secret'];
function achievements(uid) {
  const m = metrics(uid), all = db.prepare('select * from achievements order by rowid').all();
  const have = new Map(db.prepare('select akey, coins from user_achievements where user_id=?').all(uid).map(r => [r.akey, r.coins]));
  all.forEach(a => { if (!have.has(a.akey) && a.kind !== 'manual' && (m[a.kind] || 0) >= a.target) { db.prepare('insert into user_achievements(user_id,akey,coins) values(?,?,?)').run(uid, a.akey, a.coins); have.set(a.akey, a.coins); } });
  const list = all.map(a => { const e = have.has(a.akey), secret = a.hidden || a.rarity === 'secret', mask = secret && !e;
    return { key: a.akey, name: mask ? '???' : a.name, desc: mask ? 'Secret achievement. Keep playing to discover it.' : a.description, icon: mask ? '❔' : a.icon, coins: mask ? null : a.coins, rarity: mask ? 'secret' : (a.rarity || 'common'), earned: e, hidden: !!secret }; });
  const earned = [...have.values()].reduce((t, c) => t + (c || 0), 0), spent = db.prepare('select coins_spent s from users where id=?').get(uid).s || 0;
  return { list, earned, coins: earned - spent, m };
}
const FRAMES = ['gold', 'purple', 'blue', 'green', 'red', 'rainbow', 'custom'];
function look(uid) {
  const u = db.prepare('select avatar,eq_avatar,eq_title,eq_frame from users where id=?').get(uid) || {}, it = id => id ? db.prepare('select * from store_items where id=?').get(id) : null;
  const a = it(u.eq_avatar), t = it(u.eq_title), f = it(u.eq_frame);
  return { avatar: (a && a.image) || u.avatar || '', emoji: a && !a.image ? a.icon : '', tag: a ? (a.tag || a.name) : '', title: t ? t.name : '', frame: f ? f.style : '', fc1: f ? f.accent || '' : '', fc2: f ? f.bg || '' : '', fimg: f ? f.image || '' : '' };
}
function themeOf(uid) {
  const u = db.prepare('select eq_theme from users where id=?').get(uid), it = u && u.eq_theme ? db.prepare('select * from store_items where id=?').get(u.eq_theme) : null;
  return it && it.kind === 'theme' && it.bg ? { bg: it.bg, card: it.card || it.bg, accent: it.accent || '#3B82F6', image: it.image || '' } : null;
}
const myItems = uid => {
  const u = db.prepare('select eq_avatar a,eq_title t,eq_frame f,eq_theme h from users where id=?').get(uid) || {};
  return db.prepare('select p.serial,i.id,i.name,i.icon,i.image,i.kind,i.style,i.tag,i.stock,p.created from purchases p join store_items i on i.id=p.item_id where p.user_id=? order by p.id desc').all(uid)
    .map(i => ({ ...i, equipped: i.kind !== 'collectible' && [u.a, u.t, u.f, u.h].includes(i.id) }));
};

// ---------- Profile ----------
app.get('/api/profile', auth, (req, res) => {
  const u = db.prepare('select name,role,bio,avatar from users where id=?').get(req.uid), A = achievements(req.uid), st = stats();
  res.json({ id: req.uid, look: look(req.uid), streak_now: A.m.streak_now, streak: A.m.streak, name: u.name, role: u.role, bio: u.bio || '', avatar: u.avatar || '', points: A.m.score, solved: A.m.solved,
    rank: 1 + Object.entries(st).filter(([id, x]) => Number(id) !== req.uid && x.score > A.m.score).length, coins: A.coins, earned: A.earned, achievements: A.list, items: myItems(req.uid) });
});
app.post('/api/profile', auth, (req, res) => {
  const name = str(req.body.name, 30).trim();
  if (name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters' });
  if (db.prepare('select 1 from users where name=? and id!=?').get(name, req.uid)) return res.status(400).json({ error: 'That name is taken' });
  db.prepare('update users set name=?, bio=? where id=?').run(name, str(req.body.bio, 200), req.uid); res.json({ ok: true });
});
app.post('/api/profile/password', auth, (req, res) => {
  const u = db.prepare('select * from users where id=?').get(req.uid), pw = str(req.body.password, 100);
  if (hash(str(req.body.current, 100), u.salt) !== u.hash) return res.status(400).json({ error: 'Current password is wrong' });
  if (pw.length < 4) return res.status(400).json({ error: 'New password must be at least 4 characters' });
  const salt = crypto.randomBytes(8).toString('hex');
  db.prepare('update users set salt=?, hash=? where id=?').run(salt, hash(pw, salt), req.uid); res.json({ ok: true });
});
app.post('/api/profile/avatar', auth, (req, res) => {
  const img = String(req.body.image || '');
  if (img && !(img.length < 200000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(img))) return res.status(400).json({ error: 'Unsupported or too large image' });
  db.prepare('update users set avatar=? where id=?').run(img, req.uid); res.json({ ok: true });
});

// ---------- Groups ----------
const grp = id => db.prepare('select * from groups where id=?').get(Number(id));
const isMember = (gid, uid) => db.prepare('select 1 from group_members where group_id=? and user_id=?').get(gid, uid);
const canManage = (g, req) => g && (g.owner_id === req.uid || req.role === 'admin');
const memberCount = "(select count(*) from group_members where group_id=g.id)";

app.get('/api/groups', auth, (req, res) => {
  res.json(db.prepare(`select g.id,g.name,g.description,g.is_public,g.owner_id,g.code,${memberCount} members from groups g join group_members m on m.group_id=g.id where m.user_id=?`).all(req.uid)
    .map(g => ({ id: g.id, name: g.name, description: g.description || '', is_public: g.is_public, members: g.members, isOwner: g.owner_id === req.uid, code: g.owner_id === req.uid ? g.code : null })));
});
app.get('/api/groups/public', auth, (req, res) => {
  res.json(db.prepare(`select g.id,g.name,g.description,${memberCount} members from groups g where g.is_public=1 and g.id not in (select group_id from group_members where user_id=?)`).all(req.uid));
});
app.post('/api/groups', auth, (req, res) => {
  const name = str(req.body.name, 40).trim(); if (!name) return res.status(400).json({ error: 'Name required' });
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  const id = db.prepare('insert into groups(name,code,description,owner_id,is_public) values(?,?,?,?,?)').run(name, code, str(req.body.description, 300), req.uid, req.body.is_public ? 1 : 0).lastInsertRowid;
  db.prepare('insert into group_members values(?,?)').run(id, req.uid); res.json({ id });
});
app.post('/api/groups/join', auth, (req, res) => {
  const g = req.body.id ? grp(req.body.id) : db.prepare('select * from groups where code=?').get(str(req.body.code, 20).trim().toUpperCase());
  if (!g || (req.body.id && !g.is_public)) return res.status(404).json({ error: 'No group found' });
  db.prepare('insert or ignore into group_members values(?,?)').run(g.id, req.uid); res.json({ id: g.id });
});
app.get('/api/groups/:id', auth, (req, res) => {
  const g = grp(req.params.id);
  if (!g || (!isMember(g.id, req.uid) && req.role !== 'admin')) return res.status(404).json({ error: 'Group not found' });
  const st = stats();
  const members = db.prepare('select u.id,u.name,(select count(*) from submissions where user_id=u.id) subs,(select max(created) from submissions where user_id=u.id) last from users u join group_members m on m.user_id=u.id where m.group_id=?').all(g.id)
    .map(u => ({ id: u.id, name: u.name, subs: u.subs, last: u.last, score: sc(st, u.id).score, solved: sc(st, u.id).solved, isOwner: u.id === g.owner_id }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const owner = db.prepare('select name from users where id=?').get(g.owner_id);
  res.json({ id: g.id, name: g.name, description: g.description || '', is_public: g.is_public, owner: owner ? owner.name : '-', canManage: !!canManage(g, req),
    code: canManage(g, req) ? g.code : null, members, totalPoints: members.reduce((a, m) => a + m.score, 0) });
});
app.post('/api/groups/:id/update', auth, (req, res) => {
  const g = grp(req.params.id); if (!canManage(g, req)) return res.status(403).json({ error: 'Only the group owner can do that' });
  const name = str(req.body.name, 40).trim(); if (!name) return res.status(400).json({ error: 'Name required' });
  db.prepare('update groups set name=?,description=?,is_public=? where id=?').run(name, str(req.body.description, 300), req.body.is_public ? 1 : 0, g.id); res.json({ ok: true });
});
app.post('/api/groups/:id/remove', auth, (req, res) => {
  const g = grp(req.params.id); if (!canManage(g, req)) return res.status(403).json({ error: 'Only the group owner can do that' });
  const uid = Number(req.body.user_id); if (uid === g.owner_id) return res.status(400).json({ error: 'The owner cannot be removed' });
  db.prepare('delete from group_members where group_id=? and user_id=?').run(g.id, uid); res.json({ ok: true });
});
app.post('/api/groups/:id/leave', auth, (req, res) => {
  const g = grp(req.params.id); if (!g || !isMember(g.id, req.uid)) return res.status(404).json({ error: 'Group not found' });
  if (g.owner_id === req.uid) return res.status(400).json({ error: 'Owners cannot leave. Delete the group instead.' });
  db.prepare('delete from group_members where group_id=? and user_id=?').run(g.id, req.uid); res.json({ ok: true });
});
app.post('/api/groups/:id/delete', auth, (req, res) => {
  const g = grp(req.params.id); if (!canManage(g, req)) return res.status(403).json({ error: 'Only the group owner can do that' });
  dropGroup(g.id); res.json({ ok: true });
});

// ---------- Scoreboard ----------
app.get('/api/scoreboard', auth, (req, res) => {
  const gid = req.query.group ? Number(req.query.group) : null;
  if (gid && !isMember(gid, req.uid)) return res.status(403).json({ error: 'Not in this group' });
  const users = gid ? db.prepare('select u.id,u.name from users u join group_members m on m.user_id=u.id where m.group_id=?').all(gid) : db.prepare('select id,name from users').all();
  const st = stats();
  res.json(users.map(u => ({ name: u.name, score: sc(st, u.id).score, solved: sc(st, u.id).solved })).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)));
});

// ---------- Dashboards ----------
app.get('/api/dashboard', auth, (req, res) => {
  const st = stats(), me = sc(st, req.uid), cov = covered(), A = achievements(req.uid);
  const solved = new Set(db.prepare("select distinct problem_id p from submissions where user_id=? and verdict='Accepted'").all(req.uid).map(r => r.p));
  const levels = {}; Object.keys(PTS).forEach(l => levels[l] = { solved: 0, available: 0 });
  db.prepare('select id,level,topics,override from problems').all().forEach(p => { if (visible(p, cov)) levels[p.level].available++; if (solved.has(p.id)) levels[p.level].solved++; });
  const t = db.prepare("select count(*) n, coalesce(sum(verdict='Accepted'),0) a from submissions where user_id=?").get(req.uid);
  res.json({ points: me.score, solved: me.solved, rank: 1 + Object.entries(st).filter(([u, x]) => Number(u) !== req.uid && x.score > me.score).length,
    players: db.prepare('select count(*) c from users').get().c, submissions: t.n, accepted: t.a, levels,
    recent: db.prepare('select s.verdict,s.created,p.title,p.level from submissions s join problems p on p.id=s.problem_id where s.user_id=? order by s.id desc limit 5').all(req.uid),
    groups: db.prepare('select g.id,g.name from groups g join group_members m on m.group_id=g.id where m.user_id=?').all(req.uid),
    badges: A.list, coins: A.coins, streak: A.m.streak_now, best: A.m.streak });
});
app.get('/api/admin/dashboard', auth, admin, (req, res) => {
  const st = stats(), cov = covered(), probs = db.prepare('select id,level,topics,override from problems').all();
  const students = db.prepare("select u.id,u.name,(select count(*) from submissions where user_id=u.id) subs,(select max(created) from submissions where user_id=u.id) last from users u where u.role='student'").all()
    .map(u => ({ id: u.id, name: u.name, subs: u.subs, last: u.last, score: sc(st, u.id).score, solved: sc(st, u.id).solved })).sort((a, b) => b.score - a.score);
  const levels = {}; Object.keys(PTS).forEach(l => levels[l] = 0); probs.forEach(p => levels[p.level]++);
  const tp = db.prepare('select count(*) t, coalesce(sum(covered),0) c from topics').get(), sb = db.prepare("select count(*) t, coalesce(sum(verdict='Accepted'),0) a from submissions").get();
  res.json({ allUsers: req.uid === ownerId() ? db.prepare('select id,name,role from users order by id').all().map(u => ({ ...u, owner: u.id === ownerId() })) : null, users: students.length, questions: probs.length, available: probs.filter(p => visible(p, cov)).length, levels, topics: { total: tp.t, covered: tp.c }, submissions: sb.t, accepted: sb.a, students,
    active: db.prepare("select count(distinct s.user_id) c from submissions s join users u on u.id=s.user_id where u.role='student' and s.created >= datetime('now','-7 days')").get().c,
    groups: db.prepare(`select g.id,g.name,${memberCount} members,u.name owner from groups g left join users u on u.id=g.owner_id`).all() });
});

// ---------- Deleting groups and accounts ----------
function dropGroup(gid) {
  const ids = '(select id from competitions where group_id=?)';
  db.prepare('delete from team_members where comp_id in ' + ids).run(gid);
  db.prepare('delete from competition_teams where comp_id in ' + ids).run(gid);
  db.prepare('delete from competition_participants where comp_id in (select id from competitions where group_id=?)').run(gid);
  db.prepare('delete from competitions where group_id=?').run(gid);
  db.prepare('delete from group_members where group_id=?').run(gid);
  db.prepare('delete from groups where id=?').run(gid);
}
function removeUser(uid) {
  db.prepare('select id from groups where owner_id=?').all(uid).forEach(g => {
    const next = db.prepare('select user_id u from group_members where group_id=? and user_id!=? limit 1').get(g.id, uid);
    if (next) db.prepare('update groups set owner_id=? where id=?').run(next.u, g.id); else dropGroup(g.id);
  });
  ['group_members', 'submissions', 'user_achievements', 'sessions', 'competition_participants', 'purchases', 'team_members'].forEach(t => db.prepare(`delete from ${t} where user_id=?`).run(uid));
  db.prepare('delete from friendships where a=? or b=?').run(uid, uid);
  db.prepare('delete from users where id=?').run(uid);
}
app.post('/api/profile/delete', auth, (req, res) => {
  const u = db.prepare('select * from users where id=?').get(req.uid);
  if (u.role === 'admin') return res.status(400).json({ error: 'The administrator account cannot be deleted' });
  if (hash(str(req.body.password, 100), u.salt) !== u.hash) return res.status(400).json({ error: 'Wrong password' });
  removeUser(req.uid); res.json({ ok: true });
});
app.post('/api/admin/users/:id/delete', auth, admin, (req, res) => {
  const u = db.prepare('select role from users where id=?').get(Number(req.params.id));
  if (!u || u.role === 'admin') return res.status(400).json({ error: 'This account cannot be deleted' });
  removeUser(Number(req.params.id)); res.json({ ok: true });
});

// ---------- Competitions ----------
const nowStr = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const toDb = v => { const d = new Date(v); return isNaN(d) ? null : d.toISOString().slice(0, 19).replace('T', ' '); };
const status = c => { const n = nowStr(); return n < c.start_at ? 'upcoming' : n > c.end_at ? 'ended' : 'running'; };
const comp = id => db.prepare('select * from competitions where id=?').get(Number(id));
const compVisible = (c, req) => c && (c.group_id == null || req.role === 'admin' || isMember(c.group_id, req.uid));
// Participants can open a competition's questions once it has started (even if the curriculum has not unlocked them).
function compAccess(uid, pid) {
  return db.prepare('select c.problem_ids from competitions c join competition_participants x on x.comp_id=c.id where x.user_id=? and c.start_at<=?').all(uid, nowStr()).some(c => JSON.parse(c.problem_ids).includes(pid));
}
// Score = points of questions first solved inside the time window; ties go to whoever finished earlier.
function compBoard(c) {
  const pids = JSON.parse(c.problem_ids), pts = {}, solves = {}, size = c.team_size || 1;
  db.prepare('select id,level from problems').all().forEach(p => pts[p.id] = PTS[p.level]);
  db.prepare("select user_id u, problem_id p, min(created) t from submissions where verdict='Accepted' and created>=? and created<=? group by user_id, problem_id").all(c.start_at, c.end_at)
    .filter(r => pids.includes(r.p)).forEach(r => (solves[r.u] || (solves[r.u] = [])).push(r));
  // a problem solved by several teammates counts once, at the earliest time
  const score = list => { const best = {}; list.forEach(r => { if (!best[r.p] || r.t < best[r.p]) best[r.p] = r.t; }); const ps = Object.keys(best);
    return { solved: ps.length, score: ps.reduce((t, p) => t + (pts[p] || 0), 0), last: ps.reduce((m, p) => best[p] > m ? best[p] : m, '') }; };
  const rows = size > 1
    ? db.prepare('select * from competition_teams where comp_id=?').all(c.id).map(t => {
        const ms = db.prepare('select u.id,u.name from users u join team_members m on m.user_id=u.id where m.team_id=?').all(t.id);
        return { id: t.id, name: t.name, team: true, members: ms.map(m => m.name), memberIds: ms.map(m => m.id), complete: ms.length === size, ...score(ms.flatMap(m => solves[m.id] || [])) };
      })
    : db.prepare('select u.id,u.name from users u join competition_participants x on x.user_id=u.id where x.comp_id=?').all(c.id).map(u => ({ id: u.id, name: u.name, members: [u.name], memberIds: [u.id], complete: true, ...score(solves[u.id] || []) }));
  return rows.sort((a, b) => (b.complete - a.complete) || b.score - a.score || (a.last || '9').localeCompare(b.last || '9') || a.name.localeCompare(b.name));
}
app.get('/api/competitions', auth, (req, res) => {
  const mine = new Set(db.prepare('select comp_id c from competition_participants where user_id=?').all(req.uid).map(r => r.c));
  res.json(db.prepare('select c.*,g.name gname,(select count(*) from competition_participants where comp_id=c.id) people from competitions c left join groups g on g.id=c.group_id order by c.start_at desc').all()
    .filter(c => compVisible(c, req)).map(c => ({ id: c.id, name: c.name, start: c.start_at, end: c.end_at, status: status(c), group: c.gname || null, people: c.people, joined: mine.has(c.id), teamSize: c.team_size || 1 })));
});
app.post('/api/competitions', auth, (req, res) => {
  const b = req.body, name = str(b.name, 80).trim(), start = toDb(b.start), end = toDb(b.end), gid = b.group_id ? Number(b.group_id) : null;
  if (!name || !start || !end || end <= start) return res.status(400).json({ error: 'Name, start and end are required, and the end must be after the start' });
  if (gid ? !canManage(grp(gid), req) : req.role !== 'admin') return res.status(403).json({ error: gid ? 'Only the group owner can do that' : 'Only the administrator can create global competitions' });
  const cov = covered();
  const ids = [...new Set((Array.isArray(b.problem_ids) ? b.problem_ids : []).map(Number))].filter(id => { const p = db.prepare('select * from problems where id=?').get(id); return p && (req.role === 'admin' || visible(p, cov)); }).slice(0, 50);
  if (!ids.length) return res.status(400).json({ error: 'Pick at least one question' });
  const id = db.prepare('insert into competitions(name,description,start_at,end_at,group_id,created_by,problem_ids,team_size) values(?,?,?,?,?,?,?,?)').run(name, str(b.description, 500), start, end, gid, req.uid, JSON.stringify(ids), [3, 5].includes(Number(b.team_size)) ? Number(b.team_size) : 1).lastInsertRowid;
  res.json({ id });
});
app.get('/api/competitions/:id', auth, (req, res) => {
  const c = comp(req.params.id); if (!compVisible(c, req)) return res.status(404).json({ error: 'Competition not found' });
  const st = status(c), manage = req.role === 'admin' || c.created_by === req.uid, pids = JSON.parse(c.problem_ids);
  const joined = !!db.prepare('select 1 from competition_participants where comp_id=? and user_id=?').get(c.id, req.uid);
  const mySolved = new Set(db.prepare("select distinct problem_id p from submissions where user_id=? and verdict='Accepted' and created>=? and created<=?").all(req.uid, c.start_at, c.end_at).map(r => r.p));
  const problems = st !== 'upcoming' && (joined || manage) ? db.prepare('select id,title,level from problems').all().filter(p => pids.includes(p.id)).map(p => ({ id: p.id, title: p.title, level: p.level, points: PTS[p.level], solved: mySolved.has(p.id) })) : [];
  const g = c.group_id ? grp(c.group_id) : null;
  res.json({ id: c.id, name: c.name, description: c.description || '', start: c.start_at, end: c.end_at, status: st, group: g ? g.name : null, joined, canManage: manage, count: pids.length, problems, board: compBoard(c), teamSize: c.team_size || 1, myTeam: myTeam(c, req.uid) });
});
app.post('/api/competitions/:id/join', auth, (req, res) => {
  const c = comp(req.params.id); if (!compVisible(c, req)) return res.status(404).json({ error: 'Competition not found' });
  if (status(c) === 'ended') return res.status(400).json({ error: 'This competition has ended' });
  if (c.team_size > 1) return res.status(400).json({ error: 'This is a team competition: create a team or join one with its code' });
  db.prepare('insert or ignore into competition_participants values(?,?)').run(c.id, req.uid); res.json({ ok: true });
});
app.post('/api/competitions/:id/delete', auth, (req, res) => {
  const c = comp(req.params.id); if (!c || !(req.role === 'admin' || c.created_by === req.uid)) return res.status(403).json({ error: 'Not allowed' });
  db.prepare('delete from competition_participants where comp_id=?').run(c.id); db.prepare('delete from team_members where comp_id=?').run(c.id); db.prepare('delete from competition_teams where comp_id=?').run(c.id); db.prepare('delete from competitions where id=?').run(c.id); res.json({ ok: true });
});

// ---------- Store ----------
function itemView(it, uid) {
  const sold = db.prepare('select count(*) c from purchases where item_id=?').get(it.id).c, left = it.stock == null ? null : Math.max(0, it.stock - sold);
  return { id: it.id, kind: it.kind || 'collectible', image: it.image || '', style: it.style || 'gold', tag: it.tag || '', bg: it.bg || '', card: it.card || '', accent: it.accent || '', name: it.name, description: it.description || '', icon: it.icon || '🎁', price: it.price, stock: it.stock, left, sold, ends: it.ends_at, active: it.active,
    expired: !!(it.ends_at && nowStr() > it.ends_at), soldOut: left === 0, owned: !!db.prepare('select 1 from purchases where user_id=? and item_id=?').get(uid, it.id) };
}
app.get('/api/store', auth, (req, res) => {
  res.json({ coins: achievements(req.uid).coins, items: db.prepare('select * from store_items order by id desc').all().filter(i => i.active || req.role === 'admin').map(i => itemView(i, req.uid)) });
});
app.post('/api/store/:id/buy', auth, (req, res) => {
  const it = db.prepare('select * from store_items where id=?').get(Number(req.params.id));
  const fail = msg => { try { db.exec('rollback'); } catch (e) {} return res.status(400).json({ error: msg }); };
  if (!it || !it.active) return fail('This item is not in the store');
  if (it.ends_at && nowStr() > it.ends_at) return fail('This limited offer has ended');
  if (db.prepare('select 1 from purchases where user_id=? and item_id=?').get(req.uid, it.id)) return fail('You already own this item');
  const had = new Set(db.prepare('select akey from user_achievements where user_id=?').all(req.uid).map(r => r.akey));
  db.exec('begin');
  try {
    const sold = db.prepare('select count(*) c from purchases where item_id=?').get(it.id).c;
    if (it.stock != null && sold >= it.stock) return fail('Sold out');
    if (achievements(req.uid).coins < it.price) return fail('Not enough achievement points');
    db.prepare('insert into purchases(user_id,item_id,serial,price) values(?,?,?,?)').run(req.uid, it.id, sold + 1, it.price);
    db.prepare('update users set coins_spent=coalesce(coins_spent,0)+? where id=?').run(it.price, req.uid);
    db.exec('commit');
  } catch (e) { try { db.exec('rollback'); } catch (x) {} return res.status(500).json({ error: 'Purchase failed, try again' }); }
  res.json({ ok: true, unlocked: achievements(req.uid).list.filter(a => a.earned && !had.has(a.key)) });
});
const ITEM_KINDS = ['collectible', 'avatar', 'title', 'frame', 'theme'], IMG = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/;
const hex = v => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : '';
app.post('/api/admin/store', auth, admin, (req, res) => {
  const b = req.body, name = str(b.name, 60).trim(), price = Math.floor(Number(b.price)), sn = Number(b.stock);
  if (!name || !(price >= 0)) return res.status(400).json({ error: 'A name and a price of 0 or more are required' });
  const stock = (b.stock === '' || b.stock == null || isNaN(sn)) ? null : Math.max(1, Math.floor(sn)), ends = b.ends ? toDb(b.ends) : null;
  const kind = ITEM_KINDS.includes(b.kind) ? b.kind : 'collectible', img = String(b.image || '');
  if (img && (!IMG.test(img) || (['avatar', 'frame'].includes(kind) && img.length >= 250000) || (kind === 'theme' && img.length >= 900000))) return res.status(400).json({ error: 'That image is too large or not supported (use PNG, JPEG or WebP)' });
  if (kind === 'theme' && !hex(b.bg)) return res.status(400).json({ error: 'Pick a background color for the theme' });
  const f = [name, str(b.description, 200), str(b.icon, 8) || '🎁', price, stock, ends, kind, ['avatar', 'frame', 'theme'].includes(kind) ? img : '', FRAMES.includes(b.style) ? b.style : 'gold', str(b.tag, 30).trim(), hex(b.bg), hex(b.card), hex(b.accent)];
  if (b.id) db.prepare('update store_items set name=?,description=?,icon=?,price=?,stock=?,ends_at=?,kind=?,image=?,style=?,tag=?,bg=?,card=?,accent=? where id=?').run(...f, Number(b.id));
  else db.prepare('insert into store_items(name,description,icon,price,stock,ends_at,kind,image,style,tag,bg,card,accent) values(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...f);
  res.json({ ok: true });
});
app.post('/api/admin/store/:id/active', auth, admin, (req, res) => { db.prepare('update store_items set active=? where id=?').run(req.body.active ? 1 : 0, Number(req.params.id)); res.json({ ok: true }); });
app.post('/api/admin/store/:id/delete', auth, admin, (req, res) => {
  if (db.prepare('select 1 from purchases where item_id=?').get(Number(req.params.id))) return res.status(400).json({ error: 'Already bought by someone. Remove it from the store instead.' });
  db.prepare('delete from store_items where id=?').run(Number(req.params.id)); res.json({ ok: true });
});

// ---------- Achievement management ----------
const KINDS = ['solved', 'points', 'level_easy', 'level_intermediate', 'level_hard', 'level_extreme', 'every_level', 'streak', 'first_try', 'fail_then_solve', 'max_fails', 'extreme_day', 'night', 'early', 'topic_loops', 'topic_conditions', 'topic_math', 'competitions', 'comp_top50', 'comp_top10', 'comp_top3', 'comp_wins', 'global_top1', 'submissions', 'accepted', 'groups', 'purchases', 'manual'];
app.get('/api/admin/achievements', auth, admin, (req, res) => {
  res.json({ kinds: KINDS, rarities: RARITIES, students: db.prepare("select id,name from users where role='student' order by name").all(),
    list: db.prepare('select a.*,(select count(*) from user_achievements where akey=a.akey) earned_by from achievements a order by rowid').all() });
});
app.post('/api/admin/achievements', auth, admin, (req, res) => {
  const b = req.body, name = str(b.name, 60).trim();
  if (!name || !KINDS.includes(b.kind)) return res.status(400).json({ error: 'A name and a condition are required' });
  const rarity = RARITIES.includes(b.rarity) ? b.rarity : 'common';
  const f = [name, str(b.description, 200), str(b.icon, 8) || '★', Math.max(0, Math.floor(Number(b.coins)) || 0), b.kind, Math.max(1, Math.floor(Number(b.target)) || 1), b.hidden || rarity === 'secret' ? 1 : 0, rarity];
  if (b.akey) db.prepare('update achievements set name=?,description=?,icon=?,coins=?,kind=?,target=?,hidden=?,rarity=? where akey=?').run(...f, String(b.akey));
  else db.prepare('insert into achievements(name,description,icon,coins,kind,target,hidden,rarity,akey) values(?,?,?,?,?,?,?,?,?)').run(...f, 'a' + Date.now().toString(36));
  res.json({ ok: true });
});
app.post('/api/admin/achievements/:key/delete', auth, admin, (req, res) => { db.prepare('delete from achievements where akey=?').run(req.params.key); res.json({ ok: true }); });
app.post('/api/admin/achievements/:key/award', auth, admin, (req, res) => {
  const a = db.prepare('select * from achievements where akey=?').get(req.params.key), u = db.prepare("select id from users where id=? and role='student'").get(Number(req.body.user_id));
  if (!a || !u) return res.status(400).json({ error: 'Pick an achievement and a student' });
  db.prepare('insert or ignore into user_achievements(user_id,akey,coins) values(?,?,?)').run(u.id, a.akey, a.coins); res.json({ ok: true });
});

// ---------- Equip, public profiles, admin roles ----------
app.post('/api/profile/equip', auth, (req, res) => {
  const slot = req.body.slot, id = req.body.item_id ? Number(req.body.item_id) : null;
  if (!['avatar', 'title', 'frame', 'theme'].includes(slot)) return res.status(400).json({ error: 'Unknown slot' });
  if (id) { const it = db.prepare('select i.kind from purchases p join store_items i on i.id=p.item_id where p.user_id=? and p.item_id=?').get(req.uid, id); if (!it || it.kind !== slot) return res.status(400).json({ error: 'You do not own that item' }); }
  db.prepare(`update users set eq_${slot}=? where id=?`).run(id, req.uid); res.json({ ok: true });
});
app.get('/api/users/search', auth, (req, res) => {
  const q = str(req.query.q, 30).trim(); if (!q) return res.json([]);
  res.json((/^\d+$/.test(q) ? db.prepare('select id,name from users where id=?').all(Number(q)) : db.prepare('select id,name from users where name like ? limit 10').all('%' + q + '%')).map(u => ({ id: u.id, name: u.name, relation: u.id === req.uid ? 'self' : rel(req.uid, u.id) })));
});
app.get('/api/users/:id', auth, (req, res) => {
  const u = db.prepare('select id,name,role,bio from users where id=?').get(Number(req.params.id)); if (!u) return res.status(404).json({ error: 'No student with that ID' });
  const A = achievements(u.id), st = stats();
  res.json({ relation: u.id === req.uid ? 'self' : rel(req.uid, u.id), id: u.id, name: u.name, role: u.role, bio: u.bio || '', look: look(u.id), points: A.m.score, solved: A.m.solved, streak_now: A.m.streak_now, streak: A.m.streak,
    rank: 1 + Object.entries(st).filter(([id, x]) => Number(id) !== u.id && x.score > A.m.score).length,
    titles: db.prepare("select i.name from purchases p join store_items i on i.id=p.item_id where p.user_id=? and i.kind='title'").all(u.id).map(r => r.name), achievements: A.list.filter(a => a.earned) });
});
app.post('/api/admin/users/:id/role', auth, admin, (req, res) => {
  if (req.uid !== ownerId()) return res.status(403).json({ error: 'Only the owner can add or remove admins' });
  const id = Number(req.params.id); if (id === req.uid) return res.status(400).json({ error: 'You cannot change your own role' });
  if (!db.prepare('select 1 from users where id=?').get(id)) return res.status(404).json({ error: 'User not found' });
  db.prepare('update users set role=? where id=?').run(req.body.role === 'admin' ? 'admin' : 'student', id); res.json({ ok: true });
});

// ---------- Run (test input, not graded) and judge check ----------
const lastRun = {};
app.post('/api/run', auth, async (req, res) => {
  const code = str(req.body.code, 100000);
  if (!code.trim()) return res.status(400).json({ error: 'Write some code first' });
  if (Date.now() - (lastRun[req.uid] || 0) < 3000) return res.status(429).json({ error: 'Please wait a few seconds between runs' });
  lastRun[req.uid] = Date.now();
  try {
    const o = await run(code, str(req.body.input, 5000), null, { time_limit: 2, mem_limit: 256 });
    res.json({ status: KIND_TEXT[o.kind], stdout: o.stdout, stderr: o.stderr, compile: o.compile, time: o.time });
  } catch (e) { res.status(502).json({ error: 'Judge unavailable: ' + e.message }); }
});
app.get('/api/admin/judge-test', auth, admin, async (req, res) => {
  try {
    const o = await run('#include <iostream>\nint main() { std::cout << "OK"; return 0; }', '', 'OK', { time_limit: 2, mem_limit: 256 });
    const ok = o.kind === 'ok' && norm(o.stdout) === 'OK';
    res.json({ ok, message: ok ? `The judge works: it compiled and ran a C++ test program (${PROVIDER === 'judge0' ? 'Judge0' : 'onlinecompiler.io, ' + OC_COMPILER}).` : 'The judge answered but the test failed: ' + KIND_TEXT[o.kind] + ' ' + (o.compile || o.stderr || o.stdout).slice(0, 300) });
  } catch (e) { res.json({ ok: false, message: 'Problem: ' + e.message }); }
});

// ---------- Owner: the first admin. Only the owner can add or remove admins ----------
function ownerId() {
  const m = db.prepare("select v from meta where k='owner_id'").get();
  if (m) return Number(m.v);
  const a = db.prepare("select min(id) i from users where role='admin'").get().i;
  if (a != null) db.prepare("insert or ignore into meta values('owner_id',?)").run(String(a));
  return a;
}

// ---------- Friends ----------
const rel = (me, other) => {
  const r = db.prepare('select a,status from friendships where (a=? and b=?) or (a=? and b=?)').get(me, other, other, me);
  return !r ? 'none' : r.status === 'accepted' ? 'friends' : r.a === me ? 'sent' : 'received';
};
const person = (id, st) => { const u = db.prepare('select id,name from users where id=?').get(id); return u && { id: u.id, name: u.name, look: look(u.id), points: sc(st, u.id).score, solved: sc(st, u.id).solved }; };
app.get('/api/friends', auth, (req, res) => {
  const st = stats(), rows = db.prepare('select a,b,status from friendships where a=? or b=?').all(req.uid, req.uid);
  const pick = f => rows.filter(f).map(r => person(r.a === req.uid ? r.b : r.a, st)).filter(Boolean);
  res.json({ friends: pick(r => r.status === 'accepted'), received: pick(r => r.status === 'pending' && r.b === req.uid), sent: pick(r => r.status === 'pending' && r.a === req.uid) });
});
app.post('/api/friends/add', auth, (req, res) => {
  const id = Number(req.body.id);
  if (!id || id === req.uid || !db.prepare('select 1 from users where id=?').get(id)) return res.status(400).json({ error: 'No student with that ID' });
  const r = rel(req.uid, id);
  if (r === 'none') db.prepare("insert into friendships(a,b,status) values(?,?,'pending')").run(req.uid, id);
  else if (r === 'received') db.prepare("update friendships set status='accepted' where a=? and b=?").run(id, req.uid);
  res.json({ ok: true });
});
app.post('/api/friends/respond', auth, (req, res) => {
  const id = Number(req.body.id);
  if (req.body.accept) db.prepare("update friendships set status='accepted' where a=? and b=? and status='pending'").run(id, req.uid);
  else db.prepare("delete from friendships where a=? and b=? and status='pending'").run(id, req.uid);
  res.json({ ok: true });
});
app.post('/api/friends/remove', auth, (req, res) => {
  const id = Number(req.body.id); db.prepare('delete from friendships where (a=? and b=?) or (a=? and b=?)').run(req.uid, id, id, req.uid); res.json({ ok: true });
});

// ---------- Curriculum: add a topic to an existing section or a new one ----------
app.post('/api/admin/topics/add', auth, admin, (req, res) => {
  const name = str(req.body.name, 60).trim(), grp = str(req.body.grp, 40).trim();
  if (!name || !grp) return res.status(400).json({ error: 'A topic name and a section are required' });
  const id = 't' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), pos = (db.prepare('select max(pos) m from topics').get().m || 0) + 1;
  db.prepare('insert into topics(id,grp,name,covered,pos) values(?,?,?,0,?)').run(id, grp, name, pos); res.json({ ok: true });
});

// ---------- Team competitions (teams of 3 or 5) ----------
function myTeam(c, uid) {
  if (!(c.team_size > 1)) return null;
  const t = db.prepare('select t.* from competition_teams t join team_members m on m.team_id=t.id where t.comp_id=? and m.user_id=?').get(c.id, uid); if (!t) return null;
  return { id: t.id, name: t.name, code: t.code, size: c.team_size, isCaptain: t.captain_id === uid, members: db.prepare('select u.name from users u join team_members m on m.user_id=u.id where m.team_id=?').all(t.id).map(m => m.name) };
}
function teamComp(req, res) {
  const c = comp(req.params.id);
  if (!compVisible(c, req)) { res.status(404).json({ error: 'Competition not found' }); return null; }
  if (!(c.team_size > 1)) { res.status(400).json({ error: 'This is an individual competition' }); return null; }
  if (status(c) === 'ended') { res.status(400).json({ error: 'This competition has ended' }); return null; }
  return c;
}
const inTeam = (cid, uid) => db.prepare('select 1 from team_members where comp_id=? and user_id=?').get(cid, uid);
app.post('/api/competitions/:id/team/create', auth, (req, res) => {
  const c = teamComp(req, res); if (!c) return;
  if (inTeam(c.id, req.uid)) return res.status(400).json({ error: 'You are already in a team' });
  const name = str(req.body.name, 30).trim(); if (!name) return res.status(400).json({ error: 'Give your team a name' });
  const id = db.prepare('insert into competition_teams(comp_id,name,code,captain_id) values(?,?,?,?)').run(c.id, name, crypto.randomBytes(3).toString('hex').toUpperCase(), req.uid).lastInsertRowid;
  db.prepare('insert into team_members values(?,?,?)').run(id, c.id, req.uid);
  db.prepare('insert or ignore into competition_participants values(?,?)').run(c.id, req.uid); res.json({ ok: true });
});
app.post('/api/competitions/:id/team/join', auth, (req, res) => {
  const c = teamComp(req, res); if (!c) return;
  if (inTeam(c.id, req.uid)) return res.status(400).json({ error: 'You are already in a team' });
  const t = db.prepare('select * from competition_teams where comp_id=? and code=?').get(c.id, str(req.body.code, 20).trim().toUpperCase());
  if (!t) return res.status(404).json({ error: 'No team with that code in this competition' });
  if (db.prepare('select count(*) n from team_members where team_id=?').get(t.id).n >= c.team_size) return res.status(400).json({ error: 'That team is already full' });
  db.prepare('insert into team_members values(?,?,?)').run(t.id, c.id, req.uid);
  db.prepare('insert or ignore into competition_participants values(?,?)').run(c.id, req.uid); res.json({ ok: true });
});
app.post('/api/competitions/:id/team/leave', auth, (req, res) => {
  const c = teamComp(req, res); if (!c) return;
  const t = db.prepare('select t.* from competition_teams t join team_members m on m.team_id=t.id where t.comp_id=? and m.user_id=?').get(c.id, req.uid);
  if (!t) return res.status(400).json({ error: 'You are not in a team' });
  db.prepare('delete from team_members where team_id=? and user_id=?').run(t.id, req.uid);
  db.prepare('delete from competition_participants where comp_id=? and user_id=?').run(c.id, req.uid);
  const next = db.prepare('select min(user_id) u from team_members where team_id=?').get(t.id).u;
  if (next == null) db.prepare('delete from competition_teams where id=?').run(t.id); else if (t.captain_id === req.uid) db.prepare('update competition_teams set captain_id=? where id=?').run(next, t.id);
  res.json({ ok: true });
});

app.listen(process.env.PORT || 3000, () => console.log('CPP Arena running - CodeArena by Philopateer Baher Fayez'));
