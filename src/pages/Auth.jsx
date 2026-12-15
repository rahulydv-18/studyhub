import { useState } from "react";
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { createProfile, useApp } from "../store";

const friendly = (e) => {
  const c = e?.code || "";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found")) return "Email or password is wrong.";
  if (c.includes("email-already")) return "This email is already registered. Please sign in.";
  if (c.includes("weak-password")) return "Password must be at least 6 characters.";
  if (c.includes("invalid-email")) return "Please enter a valid email.";
  if (c.includes("popup-closed")) return "";
  if (c.includes("unauthorized-domain")) return "This website address is not allowed yet. Add it in Firebase > Authentication > Settings > Authorized domains.";
  if (c.includes("network")) return "No internet connection.";
  return "Something went wrong. Please try again.";
};

export function AuthScreen() {
  const [mode, setMode] = useState("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ err: "", info: "" });

  const run = async (fn) => {
    setBusy(true); setMsg({ err: "", info: "" });
    try { await fn(); } catch (e) { setMsg({ err: friendly(e), info: "" }); }
    setBusy(false);
  };
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (mode === "in") await signInWithEmailAndPassword(auth, email.trim(), pass);
      else {
        const c = await createUserWithEmailAndPassword(auth, email.trim(), pass);
        if (name.trim()) await updateProfile(c.user, { displayName: name.trim() });
      }
    });
  };
  const reset = () => {
    if (!email.trim()) return setMsg({ err: "Type your email first, then tap Forgot password.", info: "" });
    run(async () => { await sendPasswordResetEmail(auth, email.trim()); setMsg({ err: "", info: "Reset link sent. Check your email." }); });
  };

  return (
    <div className="welcome">
      <div className="logo">StudyHub</div>
      <h1>Prepare smarter for your exams</h1>
      <p>Practice tests, notes, previous papers and your progress in one place.</p>
      <button className="btn google" disabled={busy} onClick={() => run(() => signInWithPopup(auth, googleProvider))}>Continue with Google</button>
      <div className="or"><span>or use email</span></div>
      <form onSubmit={submit} className="formcol">
        {mode === "up" && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />}
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="email" required />
        <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Password (6+ characters)" autoComplete={mode === "in" ? "current-password" : "new-password"} required />
        {msg.err && <p className="bad">{msg.err}</p>}
        {msg.info && <p className="ok">{msg.info}</p>}
        <button className="btn" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</button>
      </form>
      <div className="linkrow">
        <button className="linkbtn" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "New here? Create account" : "Have an account? Sign in"}</button>
        {mode === "in" && <button className="linkbtn" onClick={reset}>Forgot password?</button>}
      </div>
    </div>
  );
}

export function Onboarding() {
  const { user, classes, catalogReady } = useApp();
  const [name, setName] = useState(user.displayName || "");
  const [classId, setClassId] = useState("");
  const chosen = classId || classes[0]?.id || "";
  return (
    <div className="welcome">
      <div className="logo">StudyHub</div>
      <h1>Almost done</h1>
      <p>Tell us your name and class. You can change this later.</p>
      <label>Your name</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name" />
      <label>Your class</label>
      {!catalogReady ? <p className="note">Loading classes...</p> : classes.length === 0 ? (
        <p className="note">No classes have been added yet. You can continue and pick a class later.</p>
      ) : (
        <select value={chosen} onChange={(e) => setClassId(e.target.value)}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
      <button className="btn" disabled={!name.trim()} onClick={() => createProfile(user.uid, { name: name.trim(), classId: chosen })}>Start learning</button>
    </div>
  );
}
