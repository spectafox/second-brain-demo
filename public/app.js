// The public second brain demo: ask a question, see the answer, and see where it lives on the map.
// Notes and people are in notes.js, the plain lookup is in search.js, and the AI answers come from /api/ask (worker/ask.js).
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const notes = { ...window.COMPANY_NOTES }, PEOPLE = window.COMPANY_PEOPLE, EXAMPLES = window.COMPANY_QUESTIONS;
  const TAUGHT = 'You Taught It', SAMPLE = 'Can I give a customer $150 off?';

  // ---------- Map: notes bunch up by department. Each small dot is one fact inside the note it hangs from. ----------
  // Every dot has a fixed home, so nothing drifts. name: [color, label spot, glow (x, y, rx, ry), notes]
  const HUB = 'Start Here';
  const GROUPS = {
    Company: ['#e8ecff', null, [500, 390, 150, 130], { [HUB]: [500, 400], 'Company Facts': [418, 325], 'To-Do': [578, 318] }],
    Money: ['#ffb866', [205, 30], [205, 175, 190, 165], { Finances: [228, 188], Pricing: [330, 128], 'Payments and Billing': [185, 92], 'Goals and Numbers': [98, 172], 'Weekly Review': [178, 278] }],
    Customers: ['#5fe0ff', [775, 30], [775, 185, 215, 170], { 'SOP Refunds': [742, 192], 'SOP Complaints': [856, 158], 'SOP Billing Disputes': [848, 258], 'Objection Playbook': [638, 132], 'Care Club': [752, 88], Warranty: [702, 284], Marketing: [905, 72] }],
    'In the field': ['#5eeaa5', [815, 452], [815, 605, 190, 165], { 'SOP Service Call': [782, 572], 'SOP Scheduling': [895, 522], Safety: [712, 660], 'Trucks and Tools': [905, 640], 'Common Repairs': [815, 712] }],
    People: ['#ff8fc7', [185, 430], [205, 590, 205, 170], { 'Who Does What': [222, 562], 'Team Directory': [112, 500], 'HR Policies': [98, 612], 'Pay and Reviews': [165, 702], Hiring: [272, 690], 'New Hire Onboarding': [345, 612] }],
    'Learning and tools': ['#b79bff', [520, 562], [520, 670, 140, 110], { 'Training Library': [520, 636], 'AI Guidelines': [452, 722], 'IT Help': [592, 718] }],
  };
  const map = $('map'), nodes = {}, edges = [], facts = [];
  const svg = (tag, at, parent) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; };
  const defs = svg('defs', {}, map);
  const [glowLayer, lineLayer, factLayer, signalLayer, dotLayer] = [0, 0, 0, 0, 0].map(() => svg('g', {}, map));

  const linksOf = (n) => [...notes[n].matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]).filter((t) => notes[t] && t !== n);
  const linesOf = (n) => notes[n].split('\n').slice(1).map((l) => l.replace(/\[\[[^\]]*\]\]/g, '').trim()).filter((l) => l && l !== '## Links');
  function curve([x1, y1], [x2, y2], bend = 0.1) {
    return `M${x1} ${y1}Q${(x1 + x2) / 2 + (y2 - y1) * bend} ${(y1 + y2) / 2 - (x2 - x1) * bend} ${x2} ${y2}`;
  }
  function addEdge(a, b) {
    if (edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
    const near = nodes[a].group === nodes[b].group;
    edges.push({ a, b, path: svg('path', { class: 'edge' + (near ? ' near' : ''), d: curve(nodes[a].at, nodes[b].at), stroke: near ? nodes[a].color : '#8f8cff' }, lineLayer) });
  }
  function listen(target, n, line) {
    target.onpointerenter = (e) => { if (e.pointerType === 'mouse' && !pinned) show(n, false, line); };
    target.onpointerleave = (e) => { if (e.pointerType === 'mouse' && !pinned) hide(); };
    target.onclick = () => (pinned === n && line === undefined ? hide() : show(n, true, line));
  }
  function addNode(n, at, color, r, group) {
    const g = svg('g', { class: 'node' + (n === HUB ? ' hub' : ''), tabindex: 0, role: 'button', 'aria-label': 'Read the note: ' + n, transform: `translate(${at[0]} ${at[1]})` }, dotLayer);
    svg('circle', { r: r + 9, fill: 'transparent' }, g);
    svg('circle', { class: 'halo', r: r * 1.8, fill: color }, g);
    svg('circle', { r, fill: color }, g);
    svg('text', { y: r + 18 }, g).textContent = n === HUB ? 'Juniper Bay' : n;
    nodes[n] = { g, at, color, r, group };
    listen(g, n);
    g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(n, true); } };
  }

  // Settle the fact dots around their notes once, before anything is drawn: close to home, clear of names and each other.
  function placeFacts() {
    const labels = Object.entries(nodes).map(([n, d]) => ({ x: d.at[0], y: d.at[1] + d.r + 13, w: (n === HUB ? 11 : n.length) * 4.3 + 7, h: 11 }));
    for (const [n, d] of Object.entries(nodes)) {
      linesOf(n).forEach((l, i) => {
        if (l.startsWith('## ')) return;
        const turn = i * 2.4 + d.at[0], far = d.r + 15 + (i * 7) % 26;
        facts.push({ n, line: i, d, far, x: d.at[0] + Math.cos(turn) * far, y: d.at[1] + Math.sin(turn) * far });
      });
    }
    for (let step = 0; step < 160; step++) {
      for (const f of facts) {
        for (const o of facts) {
          if (o === f) continue;
          const dx = f.x - o.x, dy = f.y - o.y, gap = Math.hypot(dx, dy) || 0.1;
          if (gap < 13) { f.x += dx / gap * (13 - gap) * 0.4; f.y += dy / gap * (13 - gap) * 0.4; }
        }
        for (const n in nodes) {
          const o = nodes[n], dx = f.x - o.at[0], dy = f.y - o.at[1], gap = Math.hypot(dx, dy) || 0.1, room = o.r + 11;
          if (gap < room) { f.x += dx / gap * (room - gap); f.y += dy / gap * (room - gap); }
        }
        for (const b of labels) {
          const dx = f.x - b.x, dy = f.y - b.y;
          if (Math.abs(dx) < b.w && Math.abs(dy) < b.h) f.y += (dy < 0 ? -1 : 1) * 2.5;
        }
        const dx = f.x - f.d.at[0], dy = f.y - f.d.at[1], gap = Math.hypot(dx, dy) || 0.1, pull = (f.far - gap) * 0.12;
        f.x += dx / gap * pull; f.y += dy / gap * pull;
      }
    }
    facts.forEach((f, i) => {
      f.g = svg('g', { class: 'fact', style: `--d:${(i * 137) % 1400}ms` }, factLayer);
      svg('path', { d: `M${f.d.at[0]} ${f.d.at[1]}L${f.x} ${f.y}`, stroke: f.d.color }, f.g);
      svg('circle', { cx: f.x, cy: f.y, r: 2 + (i * 5) % 3 * 0.6, fill: f.d.color }, f.g);
      listen(svg('circle', { cx: f.x, cy: f.y, r: 7, fill: 'transparent' }, f.g), f.n, f.line);
    });
  }

  // ---------- The note card: hover to peek, click to keep it open. The page never scrolls. ----------
  let pinned = null, sources = [];
  // Reading a note lights up its neighbors. An answer lights up only the notes it came from, tied to the center.
  function light(list, answer) {
    map.classList.toggle('focus', !!list.length);
    signalLayer.style.display = answer ? '' : 'none';
    const near = new Set(answer && list.length ? [HUB, ...list] : list);
    for (const e of edges) {
      const on = !answer && (list.includes(e.a) || list.includes(e.b)); // answers draw their own trails, see signal()
      e.path.classList.toggle('on', on);
      if (on) { near.add(e.a); near.add(e.b); }
    }
    for (const n in nodes) { nodes[n].g.classList.toggle('hit', list.includes(n)); nodes[n].g.classList.toggle('on', near.has(n)); }
    for (const f of facts) f.g.classList.toggle('on', list.includes(f.n));
  }
  // One beam of light from the center to each note the answer came from. The dots themselves stay put.
  function signal(list) {
    signalLayer.replaceChildren();
    for (const n of list) if (n !== HUB && nodes[n]) {
      svg('path', { class: 'signal', pathLength: 1, d: curve(nodes[HUB].at, nodes[n].at, 0.16) }, signalLayer);
      svg('path', { class: 'trail', d: curve(nodes[HUB].at, nodes[n].at, 0.16), stroke: nodes[n].color }, signalLayer);
    }
  }
  function show(n, pin, line) {
    const box = $('noteText');
    box.replaceChildren(el('h2', n));
    linesOf(n).forEach((l, i) => box.appendChild(l.startsWith('## ') ? el('h3', l.slice(3)) : el('p', l.replace(/^- /, ''), i === line ? 'this' : '')));
    const card = $('note'), area = $('mapcard').getBoundingClientRect(), dot = nodes[n].g.getBoundingClientRect();
    pinned = pin ? n : null;
    card.hidden = false; card.classList.toggle('pinned', !!pin); card.scrollTop = 0;
    const mark = box.querySelector('.this');
    if (mark) card.scrollTop = mark.offsetTop - card.clientHeight / 2;
    // Sit beside the dot, on whichever side has room, and stay inside the map.
    const right = dot.right - area.left + 26, left = dot.left - area.left - card.offsetWidth - 26;
    const x = right + card.offsetWidth < area.width - 12 ? right : left;
    const y = dot.top + dot.height / 2 - area.top - card.offsetHeight / 2;
    card.style.left = Math.max(12, Math.min(area.width - card.offsetWidth - 12, x)) + 'px';
    card.style.top = Math.max(12, Math.min(area.height - card.offsetHeight - 12, y)) + 'px';
    light([n]);
  }
  function hide() { pinned = null; $('note').hidden = true; $('browse').value = ''; light(sources, true); }
  $('close').onclick = hide;
  addEventListener('keydown', (e) => e.key === 'Escape' && hide());
  $('mapcard').addEventListener('click', (e) => { if (pinned && !e.target.closest('.node,.fact,#note,select')) hide(); });
  addEventListener('resize', () => pinned && show(pinned, true));

  function build() {
    const count = {};
    for (const n in notes) for (const t of linksOf(n)) { count[n] = (count[n] || 0) + 1; count[t] = (count[t] || 0) + 1; }
    Object.entries(GROUPS).forEach(([name, [color, label, [cx, cy, rx, ry], spots]], i) => {
      const fade = svg('radialGradient', { id: 'glow' + i }, defs);
      svg('stop', { offset: 0, 'stop-color': color, 'stop-opacity': 0.17 }, fade);
      svg('stop', { offset: 1, 'stop-color': color, 'stop-opacity': 0 }, fade);
      svg('ellipse', { cx, cy, rx, ry, fill: `url(#glow${i})` }, glowLayer);
      if (label) svg('text', { class: 'group', x: label[0], y: label[1], fill: color }, glowLayer).textContent = name;
      for (const n in spots) addNode(n, spots[n], color, n === HUB ? 19 : 5.5 + Math.min(count[n] || 0, 9) * 0.8, name);
    });
    for (const n in notes) for (const t of linksOf(n)) addEdge(n, t);
    placeFacts();
    $('stat').textContent = `${Object.keys(notes).length} notes · ${facts.length} facts`;
    fillBrowse();
  }
  function fillBrowse() {
    const first = el('option', 'Browse the notes'); first.value = '';
    $('browse').replaceChildren(first, ...Object.keys(notes).map((n) => { const o = el('option', n); o.value = n; return o; }));
  }
  $('browse').onchange = (e) => e.target.value && show(e.target.value, true);

  // ---------- Asking ----------
  const BASIS = { notes: 'Straight from the notes', inferred: 'Worked out from the notes', none: 'Not in the notes' };
  function peopleIn(text) { return PEOPLE.filter((p) => text.includes(p.name)).slice(0, 2); }
  function render(a) {
    const box = $('answer');
    box.className = '';
    box.replaceChildren(el('div', BASIS[a.basis], 'basis ' + a.basis), el('div', a.answer, 'say'));
    if (a.steps.length) { const ol = el('ol'); a.steps.forEach((s) => ol.appendChild(el('li', s))); box.appendChild(ol); }
    // Contact details come from the directory, never from the AI, so they are always right.
    for (const p of peopleIn(a.answer + ' ' + a.steps.join(' '))) {
      const card = el('div', '', 'person'), info = el('div');
      info.append(el('b', p.name), el('small', p.role), el('small', p.email), el('small', p.phone));
      card.append(el('i', p.name.split(' ').map((w) => w[0]).join('')), info); box.appendChild(card);
    }
    if (a.sources.length) {
      const from = el('div', 'Source: ', 'from');
      a.sources.forEach((n, i) => { if (i) from.append(', '); const b = el('button', n, 'link'); b.type = 'button'; b.onclick = () => show(n, true); from.appendChild(b); });
      box.appendChild(from);
    }
    $('left').scrollTop = 0;
    sources = a.sources; hide(); signal(a.sources);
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
    box.hidden = false; document.body.classList.add('asked');
    map.classList.remove('thinking'); sources = []; hide(); signal([]);
    // Examples, and anything the visitor taught it, are answered right here. Taught notes never leave the page.
    const quick = (notes[TAUGHT] && lookup({ [TAUGHT]: notes[TAUGHT] }, question)) || (EXAMPLES.includes(question) && lookup(notes, question));
    if (quick) return render(quick);
    box.className = 'wait'; box.replaceChildren(el('div', 'Reading the notes…'));
    map.classList.add('thinking');
    let a = null;
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }), signal: AbortSignal.timeout(20000) });
      const j = await r.json();
      if (j.ok) a = j;
    } catch { /* fall through to the plain lookup */ }
    if (mine !== turn) return;
    map.classList.remove('thinking');
    render(a || lookup(notes, question) || { basis: 'none', answer: 'I can’t find that right now. June Abernathy in the office can point you to the right person.', steps: [], sources: [] });
  }
  // The gray question is live: Enter, Tab or the button runs it. Once there is text, Tab moves on as usual.
  $('q').placeholder = SAMPLE;
  $('q').onfocus = () => $('q').select();
  $('q').onkeydown = (e) => { if (e.key === 'Tab' && !e.shiftKey && !$('q').value) { e.preventDefault(); ask(SAMPLE); } };
  $('ask').onsubmit = (e) => { e.preventDefault(); ask($('q').value.trim() ? '' : SAMPLE); };
  EXAMPLES.slice(0, 4).forEach((q) => { const b = el('button', q); b.type = 'button'; b.onclick = () => ask(q); $('try').appendChild(b); });

  $('teach').onsubmit = (e) => {
    e.preventDefault();
    const text = $('cap').value.trim();
    if (!text) return;
    notes[TAUGHT] = (notes[TAUGHT] || '# ' + TAUGHT) + '\n- ' + text;
    if (!nodes[TAUGHT]) { addNode(TAUGHT, [500, 492], '#fff27a', 9, 'Company'); addEdge(TAUGHT, HUB); fillBrowse(); }
    $('cap').value = '';
    $('status').textContent = 'Learned it. Now ask about it above. (Gone when you refresh.)';
    show(TAUGHT, true);
  };

  build();
  // A shared link such as /second-brain?q=how+do+I+handle+a+refund opens with the answer showing.
  const shared = new URLSearchParams(location.search).get('q');
  if (shared) ask(shared.slice(0, 200));
  else if (matchMedia('(pointer: fine)').matches) $('q').focus({ preventScroll: true }); // so Tab works right away
})();
