import { useState } from "react";
import * as db from "./db";
import { parseQuestions } from "./parse";
import { TYPES, useAsync } from "./App";

const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const SAMPLE = "Which gas do plants absorb? | Oxygen | Carbon dioxide | Nitrogen | Hydrogen | B | Plants use CO2 for photosynthesis.";

export default function Admin() {
  const { data: cat, reload } = useAsync(db.getCatalog, []);
  const [msg, setMsg] = useState("");
  const [tok, setTok] = useState(db.getToken()), [tokIn, setTokIn] = useState("");
  const [newClass, setNewClass] = useState(""), [newSub, setNewSub] = useState("");
  const [f, setF] = useState({ cls: "", sub: "", type: "test", chapter: "", title: "", url: "", text: "" });
  if (db.cloud && !tok) return (
    <>
      <h1 className="title">Admin</h1>
      <p className="banner">Pehli baar: apna GitHub token paste karo (README Step 3 dekho). Ye sirf is phone/browser me save hoga.</p>
      <input type="password" value={tokIn} onChange={(e) => setTokIn(e.target.value)} placeholder="GitHub token" />
      <button className="btn" disabled={!tokIn.trim()} onClick={() => { db.setToken(tokIn.trim()); setTok(tokIn.trim()); }}>Save token</button>
    </>
  );
  if (!cat) return <p className="note">Loading...</p>;

  const cls = f.cls || cat.classes[0]?.id || "";
  const subjects = cat.classes.find((c) => c.id === cls)?.subjects || [];
  const sub = subjects.some((s) => s.id === f.sub) ? f.sub : subjects[0]?.id || "";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const parsed = f.type === "test" ? parseQuestions(f.text) : null;
  const say = (m) => { setMsg(m); window.scrollTo(0, 0); };

  const saveCat = async (c) => { try { await db.saveCatalog(c); reload(); say("Saved."); } catch (e) { say("Could not save: " + e.message); } };
  const addClass = () => {
    const id = slug(newClass); if (!id || cat.classes.some((c) => c.id === id)) return say("Enter a new class name.");
    saveCat({ classes: [...cat.classes, { id, name: newClass.trim(), subjects: [] }] }); setNewClass("");
  };
  const addSubject = () => {
    const id = slug(newSub); if (!id || !cls) return say("Pick a class and enter a subject name.");
    saveCat({ classes: cat.classes.map((c) => c.id === cls ? { ...c, subjects: [...c.subjects.filter((s) => s.id !== id), { id, name: newSub.trim() }] } : c) }); setNewSub("");
  };
  const removeSubject = (id) => confirm("Remove this subject from the list? Existing content stays saved.") &&
    saveCat({ classes: cat.classes.map((c) => c.id === cls ? { ...c, subjects: c.subjects.filter((s) => s.id !== id) } : c) });

  const submit = async () => {
    if (!cls || !sub || !f.title.trim()) return say("Choose class, subject and write a title.");
    const item = { cls, sub, type: f.type, chapter: f.chapter.trim() || "General", title: f.title.trim() };
    if (f.type === "test") {
      if (!parsed.out.length || parsed.errors.length) return say("Fix the question errors first.");
      item.questions = parsed.out;
    } else {
      if (!/^https?:\/\//.test(f.url.trim())) return say("Paste a full link starting with https://");
      item.url = f.url.trim();
    }
    try { await db.addItem(item); setF({ ...f, title: "", url: "", text: "" }); say("Added! Students can see it now."); }
    catch (e) { say("Could not save: " + e.message); }
  };

  return (
    <>
      <h1 className="title">Admin</h1>
      {msg && <p className="banner">{msg}</p>}

      <h2 className="sec">Add content</h2>
      <div className="form">
        <select value={cls} onChange={(e) => setF({ ...f, cls: e.target.value, sub: "" })}>{cat.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={sub} onChange={set("sub")}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select value={f.type} onChange={set("type")}>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input value={f.chapter} onChange={set("chapter")} placeholder="Chapter (example: Chapter 1 Real Numbers)" />
        <input value={f.title} onChange={set("title")} placeholder="Title" />
        {f.type === "test" ? (
          <>
            <textarea rows={8} value={f.text} onChange={set("text")} placeholder={"One question per line:\n" + SAMPLE} />
            <small className="hint">Format: Question | A | B | C | D | Answer letter | Explanation. You can paste many lines at once, or a JSON list.</small>
            <button className="link" onClick={() => setF({ ...f, text: SAMPLE })}>Insert example line</button>
            {f.text.trim() && <p className={parsed.errors.length ? "bad" : "ok"}>{parsed.out.length} valid question(s){parsed.errors.length ? `, ${parsed.errors.length} problem(s):` : ""}</p>}
            {parsed.errors.slice(0, 5).map((e, k) => <small key={k} className="bad">{e}</small>)}
          </>
        ) : (
          <>
            <input value={f.url} onChange={set("url")} placeholder="Link (PDF, Google Drive, YouTube...)" />
            <small className="hint">PDFs: upload to your GitHub repo or Google Drive (anyone with link) and paste the link. Videos: paste the YouTube link.</small>
          </>
        )}
        <button className="btn" onClick={submit}>Add to {TYPES[f.type]}</button>
      </div>

      <h2 className="sec">Classes and subjects</h2>
      <div className="form">
        <div className="inline"><input value={newClass} onChange={(e) => setNewClass(e.target.value)} placeholder="New class (example: Class 9)" /><button className="btn ghost" onClick={addClass}>Add</button></div>
        <div className="inline"><input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder={`New subject in ${cat.classes.find((c) => c.id === cls)?.name || "class"}`} /><button className="btn ghost" onClick={addSubject}>Add</button></div>
        {subjects.map((s) => <div key={s.id} className="between"><span>{s.name}</span><button className="link bad" onClick={() => removeSubject(s.id)}>Remove</button></div>)}
        <small className="hint">To delete a test or file, open the subject and tap Delete next to it.</small>
      </div>
      {db.cloud && <button className="link" onClick={() => { db.setToken(""); setTok(""); }}>Remove saved token from this device</button>}
    </>
  );
}
