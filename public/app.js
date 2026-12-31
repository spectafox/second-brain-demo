// The public second brain demo: ask a question, see the answer, and see where it lives on the map.
// Notes and people are in notes.js, the plain lookup is in search.js, and the AI answers come from /api/ask (worker/ask.js).
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const notes = { ...window.COMPANY_NOTES }, PEOPLE = window.COMPANY_PEOPLE, EXAMPLES = window.COMPANY_QUESTIONS;
  const TAUGHT = 'You Taught It';

  // ---------- Map: every dot has a fixed home, so nothing drifts. ----------
  const GROUPS = {
    Money: ['#ffb866', { Finances: [225, 165], Pricing: [375, 95], 'Payments and Billing': [105, 245], 'Goals and Numbers': [115, 85], 'Weekly Review': [330, 245] }],
    Customers: ['#5fe0ff', { 'SOP Refunds': [650, 235], 'SOP Billing Disputes': [815, 300], 'SOP Complaints': [765, 165], 'Objection Playbook': [560, 125], 'Care Club': [690, 65], Warranty: [915, 215], Marketing: [890, 85] }],
    'In the field': ['#5eeaa5', { 'SOP Service Call': [660, 445], 'SOP Scheduling': [845, 415], Safety: [760, 535], 'Trucks and Tools': [905, 525], 'Common Repairs': [690, 640] }],
    People: ['#ff8fc7', { 'Who Does What': [335, 440], 'Team Directory': [250, 535], 'HR Policies': [165, 435], 'Pay and Reviews': [95, 535], Hiring: [135, 640], 'New Hire Onboarding': [345, 640] }],
    'Learning and tools': ['#b79bff', { 'Training Library': [500, 520], 'AI Guidelines': [520, 645], 'IT Help': [865, 640], 'Company Facts': [135, 345], 'To-Do': [500, 225] }],
  };
  const HUB = 'Start Here', map = $('map'), nodes = {}, edges = [];
  const svg = (tag, at, parent) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; };
  const lineLayer = svg('g', {}, map), dotLayer = svg('g', {}, map);

  const linksOf = (n) => [...notes[n].matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]).filter((t) => notes[t] && t !== n);
  function addEdge(a, b) {
    if (edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
    const [x1, y1] = nodes[a].at, [x2, y2] = nodes[b].at;
    const bend = 0.08, cx = (x1 + x2) / 2 + (y2 - y1) * bend, cy = (y1 + y2) / 2 - (x2 - x1) * bend;
    edges.push({ a, b, path: svg('path', { class: 'edge', d: `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}` }, lineLayer) });
  }
  function addNode(n, at, color, r) {
    const g = svg('g', { class: 'node' + (n === HUB ? ' hub' : '') + (r > 12 ? ' big' : ''), tabindex: 0, role: 'button', 'aria-label': 'Read the note: ' + n, transform: `translate(${at[0]} ${at[1]})` }, dotLayer);
    svg('circle', { r: r + 16, fill: 'transparent' }, g);
    svg('circle', { class: 'halo', r: r * 1.9, fill: color }, g);
    svg('circle', { r, fill: color }, g);
    svg('text', { y: r + 22 }, g).textContent = n === HUB ? 'Juniper Bay' : n;
    nodes[n] = { g, at };
    g.onpointerenter = (e) => { if (e.pointerType === 'mouse' && !pinned) show(n); };
    g.onpointerleave = (e) => { if (e.pointerType === 'mouse' && !pinned) hide(); };
    g.onclick = () => (pinned === n ? hide() : show(n, true));
    g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(n, true); } };
  }

  // ---------- The note card: hover to peek, click to keep it open. The page never scrolls. ----------
  let pinned = null, sources = [];
  function light(list) {
    map.classList.toggle('focus', !!list.length);
    const near = new Set(list);
    for (const e of edges) {
      const on = list.includes(e.a) || list.includes(e.b);
      e.path.classList.toggle('on', on);
      if (on) { near.add(e.a); near.add(e.b); }
    }
    for (const n in nodes) { nodes[n].g.classList.toggle('hit', list.includes(n)); nodes[n].g.classList.toggle('on', near.has(n)); }
  }
  function show(n, pin) {
    const box = $('noteText');
    box.replaceChildren(el('h2', n));
    for (const raw of notes[n].split('\n').slice(1)) {
      const l = raw.replace(/\[\[[^\]]*\]\]/g, '').trim();
      if (!l || l === '## Links') continue;
      box.appendChild(l.startsWith('## ') ? el('h3', l.slice(3)) : el('p', l.replace(/^- /, '')));
    }
    const card = $('note'), area = $('mapcard').getBoundingClientRect(), dot = nodes[n].g.getBoundingClientRect();
    pinned = pin ? n : null;
    card.hidden = false; card.classList.toggle('pinned', !!pin); card.scrollTop = 0;
    // Sit beside the dot, on whichever side has room, and stay inside the map.
    const right = dot.right - area.left + 12, left = dot.left - area.left - card.offsetWidth - 12;
    const x = right + card.offsetWidth < area.width - 12 ? right : left;
    const y = dot.top + dot.height / 2 - area.top - card.offsetHeight / 2;
    card.style.left = Math.max(12, Math.min(area.width - card.offsetWidth - 12, x)) + 'px';
    card.style.top = Math.max(12, Math.min(area.height - card.offsetHeight - 12, y)) + 'px';
    light([n]);
  }
  function hide() { pinned = null; $('note').hidden = true; $('browse').value = ''; light(sources); }
  $('close').onclick = hide;
  addEventListener('keydown', (e) => e.key === 'Escape' && hide());
  $('mapcard').addEventListener('click', (e) => { if (pinned && !e.target.closest('.node,#note,select')) hide(); });
  addEventListener('resize', () => pinned && show(pinned, true));

  function build() {
    const count = {};
    for (const n in notes) for (const t of linksOf(n)) { count[n] = (count[n] || 0) + 1; count[t] = (count[t] || 0) + 1; }
    addNode(HUB, [500, 350], '#ffffff', 24);
    for (const [name, [color, spots]] of Object.entries(GROUPS)) {
      for (const n in spots) addNode(n, spots[n], color, 7 + Math.min(count[n] || 0, 9));
      const s = el('span', name); s.style.setProperty('--c', color); $('legend').appendChild(s);
    }
    for (const n in notes) for (const t of linksOf(n)) addEdge(n, t);
    fillBrowse();
  }
  function fillBrowse() {
    const first = el('option', `Browse all ${Object.keys(notes).length} notes`); first.value = '';
    $('browse').replaceChildren(first, ...Object.keys(notes).map((n) => { const o = el('option', n); o.value = n; return o; }));
  }
  $('browse').onchange = (e) => e.target.value && show(e.target.value, true);

  // ---------- Asking ----------
  const BASIS = { notes: 'Straight from the notes', inferred: 'Worked out from the notes', none: 'Not in the notes' };
  function peopleIn(text) { return PEOPLE.filter((p) => text.includes(p.name)).slice(0, 2); }
  function render(a, quiet) {
    const box = $('answer');
    box.className = '';
    box.replaceChildren(el('div', BASIS[a.basis], 'basis ' + a.basis), el('div', a.answer));
    if (a.steps.length) { const ol = el('ol'); a.steps.forEach((s) => ol.appendChild(el('li', s))); box.appendChild(ol); }
    // Contact details come from the directory, never from the AI, so they are always right.
    for (const p of peopleIn(a.answer + ' ' + a.steps.join(' '))) {
      const card = el('div', '', 'person'), info = el('div');
      info.append(el('b', p.name), el('small', p.role), el('small', p.email + ' · ' + p.phone));
      card.append(el('i', p.name.split(' ').map((w) => w[0]).join('')), info); box.appendChild(card);
    }
    if (a.sources.length) {
      const from = el('div', a.sources.length > 1 ? 'From the notes: ' : 'From the note: ', 'from');
      a.sources.forEach((n, i) => { if (i) from.append(', '); const b = el('button', n, 'link'); b.type = 'button'; b.onclick = () => show(n, true); from.appendChild(b); });
      box.appendChild(from);
    }
    sources = quiet ? [] : a.sources; hide();
  }
  function lookup(where, question) {
    const a = window.Brain.askBrain(where, question);
    return a && { basis: 'notes', answer: a.note === 'Who Does What' ? 'Talk to ' + a.lines[0] + '.' : a.steps ? a.label + ':' : (a.label ? a.label + ': ' : '') + a.lines[0], steps: a.steps ? a.lines : [], sources: [a.note] };
  }
  let turn = 0;
  async function ask(text) {
    if (text) $('q').value = text;
    const question = $('q').value.trim();
    if (!question) return;
    const mine = ++turn, box = $('answer');
    box.hidden = false;
    // Examples, and anything the visitor taught it, are answered right here. Taught notes never leave the page.
    const quick = (notes[TAUGHT] && lookup({ [TAUGHT]: notes[TAUGHT] }, question)) || (EXAMPLES.includes(question) && lookup(notes, question));
    if (quick) return render(quick);
    box.className = 'wait'; box.replaceChildren(el('div', 'Reading the notes…'));
    let a = null;
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }), signal: AbortSignal.timeout(20000) });
      const j = await r.json();
      if (j.ok) a = j;
    } catch { /* fall through to the plain lookup */ }
    if (mine !== turn) return;
    render(a || lookup(notes, question) || { basis: 'none', answer: 'I can’t find that right now. June Abernathy in the office can point you to the right person.', steps: [], sources: [] });
  }
  $('q').onfocus = () => $('q').select();
  $('ask').onsubmit = (e) => { e.preventDefault(); ask(); };
  EXAMPLES.slice(0, 5).forEach((q) => { const b = el('button', q, 'link'); b.type = 'button'; b.onclick = () => ask(q); $('try').appendChild(b); });

  $('teach').onsubmit = (e) => {
    e.preventDefault();
    const text = $('cap').value.trim();
    if (!text) return;
    notes[TAUGHT] = (notes[TAUGHT] || '# ' + TAUGHT) + '\n- ' + text;
    if (!nodes[TAUGHT]) { addNode(TAUGHT, [500, 440], '#fff27a', 12); addEdge(TAUGHT, HUB); fillBrowse(); }
    $('cap').value = '';
    $('status').textContent = 'Learned it. Now ask about it above. (Gone when you refresh.)';
    show(TAUGHT, true);
  };

  build();
  // A shared link such as /second-brain?q=how+do+I+handle+a+refund opens with the answer showing.
  const shared = new URLSearchParams(location.search).get('q');
  if (shared) ask(shared.slice(0, 200));
  else { $('q').value = EXAMPLES[1]; $('answer').hidden = false; render(lookup(notes, EXAMPLES[1]), true); } // open with one answer already showing
})();
