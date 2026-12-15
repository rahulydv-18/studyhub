// Login = Firebase Auth only. Content = JSON files in YOUR GitHub repo (folder: content/).
// Only someone with a GitHub token for your repo (you) can change content.
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import cfg from "./firebaseConfig";

// Emails that see the Admin tab (real protection = the GitHub token, see README)
const ADMIN_EMAILS = ["rahulydv1572@gmail.com"];
const BRANCH = "main";

export const cloud = !!cfg.apiKey && !cfg.apiKey.startsWith("PASTE");
let auth;
if (cloud) auth = getAuth(initializeApp(cfg));

const ls = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const lw = (k, v) => localStorage.setItem(k, JSON.stringify(v));

// ---------- GitHub helpers ----------
const repoInfo = () => {
  const m = location.hostname.match(/^(.+)\.github\.io$/);
  return m ? { owner: m[1], repo: location.pathname.split("/")[1] } : { owner: "", repo: "" };
};
const raw = async (path, fallback) => {
  const { owner, repo } = repoInfo();
  const r = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${BRANCH}/${path}?t=${Date.now()}`);
  if (r.status === 404) return fallback;
  if (!r.ok) throw new Error("load failed");
  return r.json();
};
export const getToken = () => localStorage.getItem("ghToken") || "";
export const setToken = (t) => (t ? localStorage.setItem("ghToken", t) : localStorage.removeItem("ghToken"));
const enc = (s) => btoa(unescape(encodeURIComponent(s)));
const dec = (s) => decodeURIComponent(escape(atob(s)));
const api = (path, opt = {}) => {
  const { owner, repo } = repoInfo();
  return fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
    ...opt, headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${getToken()}` },
  });
};
// Read file, change it, write it back to GitHub
const edit = async (path, change, msg) => {
  if (!repoInfo().repo) throw new Error("Admin saving works only on your github.io site");
  let sha, cur;
  const g = await api(`${path}?ref=${BRANCH}`);
  if (g.status === 200) { const j = await g.json(); sha = j.sha; cur = JSON.parse(dec(j.content)); }
  else if (g.status === 401 || g.status === 403) throw new Error("Token is wrong or has no permission");
  else if (g.status !== 404) throw new Error("GitHub error " + g.status);
  const body = JSON.stringify({ message: msg, content: enc(JSON.stringify(change(cur), null, 1)), sha, branch: BRANCH });
  const p = await api(path, { method: "PUT", body });
  if (!p.ok) throw new Error(p.status === 404 || p.status === 403 ? "Token has no write access to this repo" : "GitHub error " + p.status);
};

// ---------- demo content (device only) ----------
const SEED_CAT = { classes: [{ id: "10", name: "Class 10", subjects: [{ id: "science", name: "Science" }] }] };
const SEED_ITEMS = [
  { id: "10__science__1", type: "test", cls: "10", sub: "science", chapter: "Chemical Reactions", title: "Quick Test", questions: [
    { q: "pH of a neutral solution is:", options: ["0", "7", "14", "1"], answer: 1, explain: "Pure water has pH 7." },
    { q: "Gas released when zinc reacts with dilute HCl:", options: ["Oxygen", "Chlorine", "Hydrogen", "Nitrogen"], answer: 2, explain: "Zn + 2HCl gives ZnCl2 + H2." },
  ] },
];
const fileOf = (cls, sub) => `content/${cls}__${sub}.json`;

// ---------- login ----------
export const onUser = (cb) => {
  if (!cloud) { cb(ls("demoUser", null)); return () => {}; }
  return onAuthStateChanged(auth, (u) => cb(u ? {
    uid: u.uid, email: u.email, name: u.displayName || (u.email || "Student").split("@")[0],
    admin: ADMIN_EMAILS.includes((u.email || "").toLowerCase()),
  } : null));
};
export const loginGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const loginEmail = (e, p, signup) => (signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, e, p);
export const demoLogin = (name) => { const u = { uid: "demo", name, admin: true }; lw("demoUser", u); return u; };
export const logout = () => (cloud ? signOut(auth) : lw("demoUser", null));

// ---------- classes, subjects, content ----------
export const getCatalog = async () => cloud ? raw("content/catalog.json", { classes: [] }) : ls("catalog", SEED_CAT);
export const saveCatalog = async (c) => cloud ? edit("content/catalog.json", () => c, "Update classes") : lw("catalog", c);

export const getItems = async (cls, sub) =>
  cloud ? raw(fileOf(cls, sub), []) : ls("items", SEED_ITEMS).filter((i) => i.cls === cls && i.sub === sub);
export const getItem = async (id) => {
  if (!cloud) return ls("items", SEED_ITEMS).find((i) => i.id === id);
  const [cls, sub] = id.split("__");
  return (await raw(fileOf(cls, sub), [])).find((i) => i.id === id);
};
export const addItem = async (item) => {
  const full = { ...item, createdAt: Date.now(), id: `${item.cls}__${item.sub}__${Date.now()}` };
  if (!cloud) return lw("items", [...ls("items", SEED_ITEMS), full]);
  return edit(fileOf(item.cls, item.sub), (cur) => [...(cur || []), full], `Add ${item.type}: ${item.title}`);
};
export const deleteItem = async (id) => {
  if (!cloud) return lw("items", ls("items", SEED_ITEMS).filter((i) => i.id !== id));
  const [cls, sub] = id.split("__");
  return edit(fileOf(cls, sub), (cur) => (cur || []).filter((i) => i.id !== id), "Delete item");
};

// ---------- student data (saved on the student's own device) ----------
export const getProfile = async (uid) => ls(`profile:${uid}`, null);
export const saveProfile = async (uid, p) => lw(`profile:${uid}`, p);
export const getAttempts = async (uid) => ls(`attempts:${uid}`, []);
export const addAttempt = async (uid, a) => lw(`attempts:${uid}`, [a, ...ls(`attempts:${uid}`, [])].slice(0, 200));
