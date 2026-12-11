export const TYPES = [
  ["test", "MCQ Tests"],
  ["note", "Notes"],
  ["important", "Important Questions"],
  ["paper", "Previous Year Papers"],
  ["sample", "Sample Papers"],
  ["video", "Videos"],
];
export const typeLabel = (t) => (TYPES.find((x) => x[0] === t) || [, t])[1];

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const daysUntil = (dateStr) => {
  if (!dateStr) return null;
  const t = new Date(dateStr + "T00:00:00");
  const n = new Date(); n.setHours(0, 0, 0, 0);
  return Math.round((t - n) / 86400000);
};
export const fmtTime = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// How a link opens inside the app
export function viewerFor(url = "") {
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  if (yt) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  const dr = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (dr) return { kind: "drive", src: `https://drive.google.com/file/d/${dr[1]}/preview` };
  return { kind: "link", src: url };
}

// ---------- MCQ text format ----------
// Q: Question text
// A) option   B) option   C) option   D) option
// Ans: B
// Exp: optional explanation
export function parseQuestions(raw) {
  const text = (raw || "").trim();
  if (!text) return { questions: [], errors: [] };
  return text.startsWith("[") ? parseJson(text) : parseText(text);
}

function parseJson(text) {
  try {
    const arr = JSON.parse(text);
    const questions = [], errors = [];
    arr.forEach((o, i) => {
      const options = (o.options || []).map(String);
      let ans = o.answer;
      if (typeof ans === "string" && /^[A-Fa-f]$/.test(ans)) ans = ans.toUpperCase().charCodeAt(0) - 65;
      if (!o.q || options.length < 2 || !Number.isInteger(ans) || ans < 0 || ans >= options.length) {
        errors.push(`Q${i + 1}: incomplete (needs q, options, answer)`);
        return;
      }
      questions.push({ q: String(o.q), options, answer: ans, explain: String(o.explain || "") });
    });
    return { questions, errors };
  } catch {
    return { questions: [], errors: ["This looks like JSON but it is not valid."] };
  }
}

function parseText(text) {
  const qRe = /^(?:Q|Question)\s*\d*\s*[:.)]\s*(.*)$/i;
  const optRe = /^\(?([A-F])[).]\s*(.*)$/i;
  const ansRe = /^(?:ans(?:wer)?|correct)\s*[:=-]?\s*\(?([A-F])\)?\s*$/i;
  const expRe = /^(?:exp(?:lanation)?|sol(?:ution)?)\s*[:=-]\s*(.*)$/i;
  const blocks = [];
  let cur = null, last = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let m;
    if ((m = line.match(qRe))) { cur = { q: m[1], options: [], answer: null, explain: "" }; blocks.push(cur); last = "q"; }
    else if (!cur) continue;
    else if ((m = line.match(ansRe))) { cur.answer = m[1].toUpperCase().charCodeAt(0) - 65; last = "a"; }
    else if ((m = line.match(expRe))) { cur.explain = m[1]; last = "e"; }
    else if ((m = line.match(optRe))) { cur.options.push(m[2]); last = "o"; }
    else if (last === "q") cur.q += " " + line;
    else if (last === "o") cur.options[cur.options.length - 1] += " " + line;
    else if (last === "e") cur.explain += " " + line;
  }
  const questions = [], errors = [];
  blocks.forEach((b, i) => {
    const n = i + 1;
    if (!b.q.trim()) errors.push(`Q${n}: question text is empty`);
    else if (b.options.length < 2) errors.push(`Q${n}: needs at least 2 options like "A) ..."`);
    else if (b.answer === null) errors.push(`Q${n}: add a line like "Ans: B"`);
    else if (b.answer >= b.options.length) errors.push(`Q${n}: the answer letter has no matching option`);
    else questions.push({ q: b.q.trim(), options: b.options, answer: b.answer, explain: b.explain.trim() });
  });
  if (!blocks.length) errors.push('Start every question with "Q:"');
  return { questions, errors };
}

export const serializeQuestions = (qs) =>
  qs.map((q) =>
    `Q: ${q.q}\n${q.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join("\n")}\nAns: ${String.fromCharCode(65 + q.answer)}${q.explain ? `\nExp: ${q.explain}` : ""}`
  ).join("\n\n");

export const EXAMPLE_MCQ = `Q: Which gas is released when zinc reacts with dilute HCl?
A) Oxygen
B) Chlorine
C) Hydrogen
D) Nitrogen
Ans: C
Exp: Zn + 2HCl gives ZnCl2 + H2.

Q: The pH of a neutral solution is
A) 0
B) 7
C) 14
D) 1
Ans: B`;
