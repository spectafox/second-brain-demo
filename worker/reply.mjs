// Turns the AI's raw reply into something safe to show, or null if it can't be read.
// Kept apart from ask.js so it can be tested without Cloudflare.
export function readReply(out, NOTES) {
  const choice = out && out.choices && out.choices[0];
  let raw = (out && out.response) || (choice && choice.message && choice.message.content);
  if (typeof raw === 'string') {
    const m = raw.replace(/<think>[\s\S]*?<\/think>/g, '').match(/\{[\s\S]*\}/);
    try { raw = JSON.parse(m[0]); } catch { return null; }
  }
  if (!raw || typeof raw.answer !== 'string' || !raw.answer.trim()) return null;
  const list = (v) => (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x.trim());
  const named = JSON.stringify(raw.sources || '').toLowerCase();
  // It sometimes cites a section heading instead of the note's title, so both count.
  const cited = (n) => [n, ...[...NOTES[n].matchAll(/^## (.+)$/gm)].map((m) => m[1])].some((h) => named.includes(JSON.stringify(h.toLowerCase())));
  const sources = Object.keys(NOTES).filter(cited).slice(0, 3);
  let basis = ['notes', 'inferred', 'none'].includes(raw.basis) ? raw.basis : 'inferred';
  if (basis === 'notes' && !sources.length) basis = 'inferred'; // never claim "from the notes" without a note to show
  return {
    ok: true,
    answer: raw.answer.trim().slice(0, 900),
    steps: list(raw.steps).slice(0, 7).map((s) => s.trim().replace(/^\d+[.)]\s*/, '').slice(0, 220)),
    basis,
    sources: basis === 'none' ? [] : sources,
  };
}
