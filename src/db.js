// One place for all data. Cloud mode = Firebase. Demo mode = this device only.
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { getFirestore, doc, getDoc, setDoc, collection, query, where, getDocs, addDoc, deleteDoc, orderBy, limit } from "firebase/firestore";
import cfg from "./firebaseConfig";

export const cloud = !!cfg.apiKey && !cfg.apiKey.startsWith("PASTE");
let auth, fs;
if (cloud) { const app = initializeApp(cfg); auth = getAuth(app); fs = getFirestore(app); }

const ls = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const lw = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const SEED_CAT = { classes: [
  { id: "10", name: "Class 10", subjects: [{ id: "science", name: "Science" }, { id: "maths", name: "Maths" }] },
  { id: "12", name: "Class 12", subjects: [{ id: "physics", name: "Physics" }] },
] };
const SEED_ITEMS = [
  { id: "s1", type: "test", cls: "10", sub: "science", chapter: "Chemical Reactions", title: "Quick Test", questions: [
    { q: "Rusting of iron is which type of reaction?", options: ["Oxidation", "Reduction", "Neutralisation", "Decomposition"], answer: 0, explain: "Iron reacts with oxygen and moisture." },
    { q: "pH of a neutral solution is:", options: ["0", "7", "14", "1"], answer: 1, explain: "Pure water has pH 7." },
    { q: "Gas released when zinc reacts with dilute HCl:", options: ["Oxygen", "Chlorine", "Hydrogen", "Nitrogen"], answer: 2, explain: "Zn + 2HCl gives ZnCl2 + H2." },
  ] },
  { id: "s2", type: "note", cls: "10", sub: "science", chapter: "All chapters", title: "NCERT Textbooks (official)", url: "https://ncert.nic.in/textbook.php" },
];

// ---------- login ----------
export const onUser = (cb) => {
  if (!cloud) { cb(ls("demoUser", null)); return () => {}; }
  return onAuthStateChanged(auth, async (u) => {
    if (!u) return cb(null);
    let admin = false;
    try { admin = (await getDoc(doc(fs, "admins", u.uid))).exists(); } catch {}
    cb({ uid: u.uid, email: u.email, name: u.displayName || (u.email || "Student").split("@")[0], admin });
  });
};
export const loginGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const loginEmail = (e, p, signup) => (signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, e, p);
export const demoLogin = (name) => { const u = { uid: "demo", name, admin: true }; lw("demoUser", u); return u; };
export const logout = () => (cloud ? signOut(auth) : lw("demoUser", null));

// ---------- classes and subjects ----------
export const getCatalog = async () =>
  cloud ? (await getDoc(doc(fs, "catalog", "main"))).data() || { classes: [] } : ls("catalog", SEED_CAT);
export const saveCatalog = async (c) => (cloud ? setDoc(doc(fs, "catalog", "main"), c) : lw("catalog", c));

// ---------- content ----------
export const getItems = async (cls, sub) => {
  if (!cloud) return ls("items", SEED_ITEMS).filter((i) => i.cls === cls && i.sub === sub);
  const s = await getDocs(query(collection(fs, "items"), where("cls", "==", cls), where("sub", "==", sub)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
};
export const getItem = async (id) => {
  if (!cloud) return ls("items", SEED_ITEMS).find((i) => i.id === id);
  const d = await getDoc(doc(fs, "items", id));
  return d.exists() ? { id: d.id, ...d.data() } : null;
};
export const addItem = async (item) => {
  const full = { ...item, createdAt: Date.now() };
  if (cloud) return addDoc(collection(fs, "items"), full);
  lw("items", [...ls("items", SEED_ITEMS), { ...full, id: "i" + Date.now() }]);
};
export const deleteItem = async (id) =>
  cloud ? deleteDoc(doc(fs, "items", id)) : lw("items", ls("items", SEED_ITEMS).filter((i) => i.id !== id));

// ---------- student data ----------
export const getProfile = async (uid) =>
  cloud ? (await getDoc(doc(fs, "users", uid))).data() : ls("profile", null);
export const saveProfile = async (uid, p) => (cloud ? setDoc(doc(fs, "users", uid), p) : lw("profile", p));
export const getAttempts = async (uid) => {
  if (!cloud) return ls("attempts", []);
  const s = await getDocs(query(collection(fs, "users", uid, "attempts"), orderBy("date", "desc"), limit(200)));
  return s.docs.map((d) => d.data());
};
export const addAttempt = async (uid, a) =>
  cloud ? addDoc(collection(fs, "users", uid, "attempts"), a) : lw("attempts", [a, ...ls("attempts", [])]);
