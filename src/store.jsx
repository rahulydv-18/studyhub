import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDoc, increment, onSnapshot, query, setDoc, updateDoc, where } from "firebase/firestore";
import { auth, db } from "./firebase";
import { dayKey } from "./utils";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

// Live list from Firestore. make() returns a query, or nothing to skip.
export function useCol(make, deps) {
  const [state, setState] = useState({ data: null, error: null });
  useEffect(() => {
    const q = make();
    if (!q) { setState({ data: null, error: null }); return; }
    setState({ data: null, error: null });
    return onSnapshot(
      q,
      (s) => setState({ data: s.docs.map((d) => ({ id: d.id, ...d.data() })), error: null }),
      (error) => setState({ data: [], error })
    );
  }, deps);
  return state;
}

export function AppProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [profile, setProfile] = useState(undefined); // null = needs onboarding
  const [isAdmin, setIsAdmin] = useState(false);
  const [settings, setSettings] = useState({});
  const [toast, setToast] = useState("");
  const [theme, setThemeState] = useState(localStorage.getItem("theme") || "auto");
  const uid = user?.uid;

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  useEffect(() => {
    const r = document.documentElement;
    theme === "auto" ? r.removeAttribute("data-theme") : r.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!uid) { setProfile(null); setIsAdmin(false); return; }
    setProfile(undefined);
    const un = onSnapshot(doc(db, "users", uid), (s) => setProfile(s.exists() ? { id: s.id, ...s.data() } : null), () => setProfile(null));
    getDoc(doc(db, "admins", (user.email || "").toLowerCase()))
      .then((s) => setIsAdmin(s.exists()))
      .catch(() => setIsAdmin(false));
    const un2 = onSnapshot(doc(db, "settings", "app"), (s) => setSettings(s.data() || {}), () => {});
    return () => { un(); un2(); };
  }, [uid]);

  const classesQ = useCol(() => uid && collection(db, "classes"), [uid]);
  const subjectsQ = useCol(() => uid && collection(db, "subjects"), [uid]);
  const attemptsQ = useCol(() => uid && query(collection(db, "attempts"), where("uid", "==", uid)), [uid]);
  const bmQ = useCol(() => uid && collection(db, "users", uid, "bookmarks"), [uid]);

  const classes = (classesQ.data || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  const subjects = (subjectsQ.data || []).slice().sort((a, b) => a.name.localeCompare(b.name));
  const attempts = (attemptsQ.data || []).slice().sort((a, b) => b.date - a.date);
  const bookmarks = Object.fromEntries((bmQ.data || []).map((b) => [b.id, b]));

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  const toggleBookmark = (id, payload) => {
    const ref = doc(db, "users", uid, "bookmarks", id);
    (bookmarks[id] ? deleteDoc(ref) : setDoc(ref, { ...payload, at: Date.now() })).catch(() => notify("Could not save. Check your internet."));
  };

  const value = {
    user, profile, isAdmin, settings, classes, subjects, attempts, bookmarks,
    catalogReady: classesQ.data !== null && subjectsQ.data !== null,
    theme, setTheme: setThemeState, notify, toast, toggleBookmark,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Save a finished test and update streak + points
export async function saveAttempt({ user, profile, test, className, subjectName, res }) {
  const points = Math.max(0, Math.round(res.score * 10));
  await addDoc(collection(db, "attempts"), {
    uid: user.uid, testId: test.id, title: test.title,
    classId: test.classId || "", subjectId: test.subjectId || "", className: className || "", subjectName: subjectName || "",
    score: res.score, correct: res.correct, wrong: res.wrong, skipped: res.skipped, total: res.total,
    seconds: res.seconds, date: Date.now(),
  });
  const today = dayKey();
  let streak = profile.streak || 0;
  if (profile.lastActive !== today) streak = profile.lastActive === dayKey(-1) ? streak + 1 : 1;
  await updateDoc(doc(db, "users", user.uid), { points: increment(points), testsTaken: increment(1), streak, lastActive: today });
}

export const createProfile = (uid, data) =>
  setDoc(doc(db, "users", uid), { ...data, points: 0, streak: 0, testsTaken: 0, showOnBoard: true, createdAt: Date.now() });
