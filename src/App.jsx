import { useEffect, useState } from "react";
import * as db from "./db";
import Admin from "./Admin";

export const TYPES = { test: "MCQ Tests", note: "Notes", important: "Important", paper: "Papers", video: "Videos" };
export const useAsync = (fn, deps) => {
  const [s, setS] = useState({ data: null, error: false, loading: true });
  const run = () => {
    setS((x) => ({ ...x, loading: true }));
    fn().then((data) => setS({ data, error: false, loading: false })).catch(() => setS({ data: null, error: true, loading: false }));
  };
  useEffect(run, deps);
  return { ...s, reload: run };
};
const useHash = () => {
  const [h, setH] = useState(location.hash);
  useEffect(() => {
    const f = () => { setH(location.hash); window.scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return h.replace(/^#\/?/, "").split("/").filter(Boolean);
};
const today = () => new Date().toISOString().slice(0, 10);
const ytId = (u = "") => (u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || [])[1];

export default function App() {
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "light");
  const [page, ...rest] = useHash();

  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("theme", theme); }, [theme]);
  useEffect(() => db.onUser(setUser), []);
  useEffect(() => {
    if (!user) { setProfile(null); setAttempts([]); return; }
    (async () => {
      const p = (await db.getProfile(user.uid)) || {};
      setProfile({ name: user.name, cls: "", bookmarks: [], streak: 0, lastDay: "", ...p });
      setAttempts(await db.getAttempts(user.uid));
    })();
  }, [user]);

  const update = (patch) => { const p = { ...profile, ...patch }; setProfile(p); db.saveProfile(user.uid, p); };
  const addAttempt = (a) => {
    setAttempts([a, ...attempts]); db.addAttempt(user.uid, a);
    const t = today();
    if (profile.lastDay !== t) {
      const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      update({ lastDay: t, streak: profile.lastDay === y ? profile.streak + 1 : 1 });
    }
  };
  const toggleBm = (q) => {
    const has = profile.bookmarks.some((b) => b.q === q.q);
    update({ bookmarks: has ? profile.bookmarks.filter((b) => b.q !== q.q) : [...profile.bookmarks, q] });
  };
  const doLogout = async () => { await db.logout(); setUser(null); location.hash = "/"; };

  if (user === undefined) return <p className="note center">Loading...</p>;
  if (!user) return <Login onUser={setUser} />;
  if (!profile) return <p className="note center">Loading your data...</p>;

  return (
    <div className="shell">
      <main className="page">
        {page === "s" && <Subject cls={rest[0]} sub={rest[1]} user={user} />}
        {page === "t" && <Test id={rest[0]} onFinish={addAttempt} bms={profile.bookmarks} toggleBm={toggleBm} />}
        {page === "progress" && <Progress attempts={attempts} streak={profile.streak} />}
        {page === "saved" && <Saved bms={profile.bookmarks} toggleBm={toggleBm} />}
        {page === "me" && <Profile {...{ user, profile, update, theme, setTheme, attempts }} onLogout={doLogout} />}
        {page === "admin" && (user.admin ? <Admin /> : <p className="note">Only admins can open this page.</p>)}
        {!["s", "t", "progress", "saved", "me", "admin"].includes(page) && <Home {...{ profile, update, attempts }} />}
      </main>
      <nav className="tabbar">
        {[["", "Home"], ["progress", "Progress"], ["saved", "Saved"], ["me", "Profile"], ...(user.admin ? [["admin", "Admin"]] : [])].map(([k, l]) => (
          <a key={k} className={(page || "") === k ? "on" : ""} href={`#/${k}`}>{l}</a>
        ))}
      </nav>
    </div>
  );
}

function Login({ onUser }) {
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [signup, setSignup] = useState(false);
  const [name, setName] = useState(""), [err, setErr] = useState("");
  const run = (fn) => async () => { setErr(""); try { await fn(); } catch (e) { setErr(e.message.replace("Firebase: ", "")); } };
  return (
    <div className="welcome">
      <div className="logo">StudyHub</div>
      <h1>Prepare smarter for your board exams</h1>
      <p>MCQ tests, notes, previous papers and your progress in one place.</p>
      {db.cloud ? (
        <>
          <button className="btn" onClick={run(db.loginGoogle)}>Continue with Google</button>
          <label>Or use email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password (6+ characters)" />
          <button className="btn ghost" onClick={run(() => db.loginEmail(email, pw, signup))}>{signup ? "Create account" : "Log in"}</button>
          <button className="link" onClick={() => setSignup(!signup)}>{signup ? "I already have an account" : "New here? Create an account"}</button>
          {err && <p className="bad">{err}</p>}
        </>
      ) : (
        <>
          <p className="banner">Demo mode: Firebase is not set up yet, so data stays on this device and every user is an admin. See README.md.</p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          <button className="btn" disabled={!name.trim()} onClick={() => onUser(db.demoLogin(name.trim()))}>Start in demo mode</button>
        </>
      )}
    </div>
  );
}

function Home({ profile, update, attempts }) {
  const { data, error } = useAsync(db.getCatalog, []);
  if (error) return <p className="note">Could not load content. Check your internet.</p>;
  if (!data) return <p className="note">Loading...</p>;
  if (!data.classes.length) return <p className="note">No classes yet. An admin can add them in the Admin tab.</p>;
  const cls = data.classes.find((c) => c.id === profile.cls) || data.classes[0];
  const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + (a.score / a.total) * 100, 0) / attempts.length) : 0;
  return (
    <>
      <header className="top">
        <p>Hello, {profile.name}</p>
        <h1>What are you studying today?</h1>
      </header>
      <div className="stats three">
        <div><b>{profile.streak}</b><small>Day streak</small></div>
        <div><b>{attempts.length}</b><small>Tests taken</small></div>
        <div><b>{avg}%</b><small>Average</small></div>
      </div>
      <div className="chips">
        {data.classes.map((c) => <button key={c.id} className={c.id === cls.id ? "chip on" : "chip"} onClick={() => update({ cls: c.id })}>{c.name}</button>)}
      </div>
      {cls.subjects.length === 0 && <p className="note">No subjects in this class yet.</p>}
      <div className="subjects">
        {cls.subjects.map((s, i) => (
          <a key={s.id} className={`subject c${i % 4}`} href={`#/s/${cls.id}/${s.id}`}>
            <span>{s.name}</span><small>Tests, notes, papers</small>
          </a>
        ))}
      </div>
    </>
  );
}

function Subject({ cls, sub, user }) {
  const [tab, setTab] = useState("test"), [chap, setChap] = useState(""), [q, setQ] = useState(""), [open, setOpen] = useState(null);
  const { data, loading, error, reload } = useAsync(() => db.getItems(cls, sub), [cls, sub]);
  const all = data || [];
  const chapters = [...new Set(all.map((i) => i.chapter).filter(Boolean))].sort();
  const items = all
    .filter((i) => i.type === tab && (!chap || i.chapter === chap) && `${i.title} ${i.chapter}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const del = async (i) => { if (confirm(`Delete "${i.title}"?`)) { await db.deleteItem(i.id); reload(); } };
  return (
    <>
      <a className="back" href="#/">Back</a>
      <h1 className="title">{sub[0].toUpperCase() + sub.slice(1)} <small>Class {cls}</small></h1>
      <div className="tabs">
        {Object.entries(TYPES).map(([k, l]) => <button key={k} className={tab === k ? "tab on" : "tab"} onClick={() => setTab(k)}>{l} ({all.filter((i) => i.type === k).length})</button>)}
      </div>
      <div className="filters">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" />
        <select value={chap} onChange={(e) => setChap(e.target.value)}>
          <option value="">All chapters</option>
          {chapters.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {error && <p className="note">Could not load. Check your internet and login.</p>}
      {loading && <p className="note">Loading...</p>}
      {!loading && !error && items.length === 0 && <p className="note">Nothing here yet.{user.admin && " Add content from the Admin tab."}</p>}
      {items.map((i) => (
        <div key={i.id} className="row col">
          <div className="between">
            {i.type === "test" ? (
              <a href={`#/t/${i.id}`}><b>{i.title}</b></a>
            ) : i.type === "video" && ytId(i.url) ? (
              <button className="link" onClick={() => setOpen(open === i.id ? null : i.id)}><b>{i.title}</b></button>
            ) : (
              <a href={i.url} target="_blank" rel="noreferrer"><b>{i.title}</b></a>
            )}
            {user.admin && <button className="link bad" onClick={() => del(i)}>Delete</button>}
          </div>
          <small>{i.chapter}{i.type === "test" && ` - ${i.questions.length} questions`}</small>
          {open === i.id && <iframe className="video" src={`https://www.youtube.com/embed/${ytId(i.url)}`} allowFullScreen title={i.title} />}
        </div>
      ))}
    </>
  );
}

const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

function Test({ id, onFinish, bms, toggleBm }) {
  const { data: item, error, loading } = useAsync(() => db.getItem(id), [id]);
  const [stage, setStage] = useState("intro"), [mode, setMode] = useState("timed");
  const [qs, setQs] = useState([]), [i, setI] = useState(0), [ans, setAns] = useState({}), [left, setLeft] = useState(0);

  useEffect(() => {
    if (stage !== "run" || mode !== "timed") return;
    if (left <= 0) return finish();
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left, stage]);

  if (error || (!loading && !item)) return <p className="note">Could not load this test.</p>;
  if (!item) return <p className="note">Loading...</p>;

  const start = (list, m) => { setQs(list); setMode(m); setI(0); setAns({}); setLeft(list.length * 60); setStage("run"); };
  const score = qs.reduce((s, q, k) => s + (ans[k] === q.answer ? 1 : 0), 0);
  function finish() {
    if (stage === "done") return;
    setStage("done");
    if (qs.length === item.questions.length)
      onFinish({ testId: item.id, title: item.title, cls: item.cls, sub: item.sub, chapter: item.chapter || "", mode, score, total: qs.length, date: new Date().toISOString() });
  }
  const isBm = (q) => bms.some((b) => b.q === q.q);

  if (stage === "intro") return (
    <>
      <a className="back" href={`#/s/${item.cls}/${item.sub}`}>Back</a>
      <h1 className="title">{item.title}</h1>
      <p className="note">{item.questions.length} questions. {item.chapter}</p>
      <button className="btn" onClick={() => start(shuffle(item.questions), "timed")}>Start timed test ({item.questions.length} min)</button>
      <button className="btn ghost" onClick={() => start(item.questions, "practice")}>Practice mode (no timer, see answers)</button>
    </>
  );

  if (stage === "done") {
    const wrong = qs.filter((q, k) => ans[k] !== q.answer);
    return (
      <>
        <div className="result"><small>Your score</small><h1>{score} / {qs.length}</h1><p>{Math.round((score / qs.length) * 100)}% correct</p></div>
        {wrong.length > 0 && <button className="btn" onClick={() => start(wrong, "practice")}>Retry the {wrong.length} wrong questions</button>}
        <a className="btn ghost" href={`#/s/${item.cls}/${item.sub}`}>Back to subject</a>
        <h2 className="sec">Review</h2>
        {qs.map((q, k) => (
          <div key={k} className="review">
            <div className="between"><b>{k + 1}. {q.q}</b><button className="star" onClick={() => toggleBm(q)} aria-label="Save question">{isBm(q) ? "★" : "☆"}</button></div>
            <p className={ans[k] === q.answer ? "ok" : "bad"}>Your answer: {ans[k] === undefined ? "Not answered" : q.options[ans[k]]}</p>
            {ans[k] !== q.answer && <p className="ok">Correct: {q.options[q.answer]}</p>}
            {q.explain && <small>{q.explain}</small>}
          </div>
        ))}
      </>
    );
  }

  const q = qs[i], locked = mode === "practice" && ans[i] !== undefined;
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0");
  return (
    <>
      <div className="testbar">
        <span>Question {i + 1} of {qs.length}</span>
        {mode === "timed" ? <span className={left < 30 ? "timer low" : "timer"}>{mm}:{ss}</span> : <span>Practice</span>}
      </div>
      <div className="progressline"><div style={{ width: `${((i + 1) / qs.length) * 100}%` }} /></div>
      <div className="between"><h2 className="q">{q.q}</h2><button className="star" onClick={() => toggleBm(q)} aria-label="Save question">{isBm(q) ? "★" : "☆"}</button></div>
      {q.options.map((o, k) => {
        let cls = "opt";
        if (locked) cls += k === q.answer ? " good" : k === ans[i] ? " wrong" : "";
        else if (ans[i] === k) cls += " on";
        return <button key={k} className={cls} disabled={locked} onClick={() => setAns({ ...ans, [i]: k })}>{o}</button>;
      })}
      {locked && q.explain && <p className="explain">{q.explain}</p>}
      <div className="nav">
        <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
        {i < qs.length - 1 ? <button className="btn" onClick={() => setI(i + 1)}>Next</button> : <button className="btn" onClick={finish}>Submit</button>}
      </div>
    </>
  );
}

function Progress({ attempts, streak }) {
  const by = {};
  attempts.forEach((a) => { const k = `${a.cls}|${a.sub}`; (by[k] = by[k] || []).push((a.score / a.total) * 100); });
  const avg = (l) => Math.round(l.reduce((s, x) => s + x, 0) / l.length);
  return (
    <>
      <h1 className="title">Your progress</h1>
      <div className="stats three">
        <div><b>{streak}</b><small>Day streak</small></div>
        <div><b>{attempts.length}</b><small>Tests</small></div>
        <div><b>{attempts.length ? avg(attempts.map((a) => (a.score / a.total) * 100)) : 0}%</b><small>Average</small></div>
      </div>
      {attempts.length === 0 && <p className="note">Take a test and your results will show up here.</p>}
      {Object.keys(by).length > 0 && <h2 className="sec">By subject</h2>}
      {Object.entries(by).map(([k, l]) => (
        <div key={k} className="row col">
          <b>Class {k.split("|")[0]} {k.split("|")[1]}</b>
          <div className="bar"><div style={{ width: `${avg(l)}%` }} /></div>
          <small>{avg(l)}% average over {l.length} test{l.length > 1 ? "s" : ""}</small>
        </div>
      ))}
      {attempts.length > 0 && <h2 className="sec">Recent tests</h2>}
      {attempts.slice(0, 15).map((a, k) => (
        <div key={k} className="row"><div><b>{a.title}</b><br /><small>{new Date(a.date).toLocaleDateString()} - {a.chapter}</small></div><b>{a.score}/{a.total}</b></div>
      ))}
    </>
  );
}

function Saved({ bms, toggleBm }) {
  const [show, setShow] = useState({});
  return (
    <>
      <h1 className="title">Saved questions</h1>
      {bms.length === 0 && <p className="note">Tap the star on any question to save it for revision.</p>}
      {bms.map((q, k) => (
        <div key={k} className="review">
          <div className="between"><b>{q.q}</b><button className="star" onClick={() => toggleBm(q)} aria-label="Remove">★</button></div>
          {show[k] ? <><p className="ok">{q.options[q.answer]}</p>{q.explain && <small>{q.explain}</small>}</> : <button className="link" onClick={() => setShow({ ...show, [k]: 1 })}>Show answer</button>}
        </div>
      ))}
    </>
  );
}

function Profile({ user, profile, update, theme, setTheme, attempts, onLogout }) {
  return (
    <>
      <h1 className="title">Profile</h1>
      <div className="row col">
        <b>{profile.name}</b>
        <small>{user.email || "Demo user"}</small>
        <small>{attempts.length} tests taken{user.admin ? " - Admin" : ""}</small>
      </div>
      <label className="lab">Display name</label>
      <input defaultValue={profile.name} onBlur={(e) => e.target.value.trim() && update({ name: e.target.value.trim() })} />
      <button className="btn ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>Switch to {theme === "dark" ? "light" : "dark"} mode</button>
      <button className="btn ghost" onClick={onLogout}>Log out</button>
    </>
  );
}
