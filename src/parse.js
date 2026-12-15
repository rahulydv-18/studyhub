// Turns pasted text into questions.
// Line format:  Question | Option A | Option B | Option C | Option D | Answer letter | Explanation
// Also accepts a JSON array: [{"q":"..","options":["..",".."],"answer":0,"explain":".."}]
export function parseQuestions(text) {
  const out = [], errors = [];
  const t = text.trim();
  if (!t) return { out, errors };
  if (t.startsWith("[")) {
    try {
      JSON.parse(t).forEach((x, i) => {
        const ok = x.q && Array.isArray(x.options) && x.options.length >= 2 && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length;
        ok ? out.push({ q: x.q, options: x.options, answer: x.answer, explain: x.explain || "" }) : errors.push(`Item ${i + 1} is not valid`);
      });
    } catch { errors.push("This is not valid JSON"); }
    return { out, errors };
  }
  t.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    const p = line.split("|").map((s) => s.trim());
    const ans = (p[5] || "").toUpperCase().charCodeAt(0) - 65;
    if (p.length < 6 || !p[0] || p.slice(1, 5).some((o) => !o)) return errors.push(`Line ${i + 1}: use Question | A | B | C | D | Answer letter | Explanation`);
    if (!(ans >= 0 && ans <= 3)) return errors.push(`Line ${i + 1}: answer must be A, B, C or D`);
    out.push({ q: p[0], options: p.slice(1, 5), answer: ans, explain: p[6] || "" });
  });
  return { out, errors };
}
