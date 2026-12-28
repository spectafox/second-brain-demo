/* The page: ask a question, browse the notes, add one, and see how they connect. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text; // textContent, never innerHTML, so typed notes can't run code
    if (className) node.className = className;
    return node;
  };

  const notes = { ...window.COMPANY_NOTES };
  const NOT_FOUND = 'That isn’t in this company’s notes. A good second brain tells you so instead of guessing.';

  /** Non-empty lines under headings that match, with bullets and link brackets removed. */
  function linesUnder(heading) {
    const out = [];
    for (const [note, body] of Object.entries(notes)) {
      let inside = false;
      for (const line of body.split(/\r?\n/)) {
        if (/^#{1,3} /.test(line)) inside = heading.test(line);
        else if (inside && line.trim()) out.push({ note, text: line.replace(/^\s*(-|\d+\.)\s*/, '').replace(/\[\[|\]\]/g, '') });
      }
    }
    return out;
  }

  function openNote(name) {
    $('noteName').textContent = name;
    $('noteText').textContent = notes[name]
      .replace(/\[\[[^\]]*\]\]/g, '')
      .replace(/\n## Links[\s\S]*/, '')
      .replace(/^#\s.*\n/, '')
      .replace(/^#+\s*/gm, '')
      .trim();
    $('note').hidden = false;
    $('note').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function ask(text) {
    if (text) $('q').value = text;
    const question = $('q').value.trim();
    if (!question) return;

    const answer = window.Brain.askBrain(notes, question);
    const box = $('answer');
    box.replaceChildren();
    if (!answer) {
      box.appendChild(el('div', NOT_FOUND, 'a-big none'));
    } else {
      if (answer.label) box.appendChild(el('div', answer.label, 'a-label'));
      if (answer.steps) {
        const list = el('ol');
        answer.lines.forEach((line) => list.appendChild(el('li', line)));
        box.appendChild(list);
      } else {
        box.appendChild(el('div', answer.lines[0], 'a-big'));
      }
      const source = el('button', `From the note: ${answer.note}`);
      source.onclick = () => openNote(answer.note);
      box.appendChild(source);
    }
    box.hidden = false;
  }

  function showShelf() {
    $('count').textContent = `${Object.keys(notes).length} notes`;
    $('shelf').replaceChildren(...Object.keys(notes).map((name) => {
      const chip = el('button', name, 'chip');
      chip.onclick = () => openNote(name);
      return chip;
    }));
  }

  /** Demo capture: kept in memory only, so it disappears on refresh. */
  function addNote() {
    const text = $('cap').value.trim();
    if (!text) return;
    const now = new Date();
    const key = `Daily log ${now.toISOString().slice(0, 10)}`;
    notes[key] = `${notes[key] || `# ${key}`}\n- ${now.toTimeString().slice(0, 5)} ${text}\n`;
    $('cap').value = '';
    $('status').textContent = 'Saved. Now ask about it above. (Demo only, gone on refresh.)';
    showShelf();
  }

  function showToday() {
    const items = linesUnder(/^#{1,3} to-?do\b/i).slice(0, 8);
    $('today').replaceChildren(...items.map((item) => el('li', item.text)));
  }

  let tip = Math.floor(Date.now() / 864e5); // a different tip each day
  function showTip() {
    const tips = linesUnder(/aphorism|^#{1,3} ideas/i);
    $('quote').textContent = tips.length ? tips[tip % tips.length].text : 'No ideas filed yet.';
  }

  function showReview() {
    const review = Object.values(notes).find((body) => /## Weekly dots review/i.test(body));
    $('coach').textContent = review
      ? review.split(/## Weekly dots review/i)[1].split(/\n## /)[0].replace(/\[\[|\]\]/g, '').trim()
      : 'Your first weekly review will show up here.';
  }

  $('ask').onsubmit = (event) => {
    event.preventDefault();
    ask();
  };
  for (const question of window.COMPANY_QUESTIONS) {
    const chip = el('button', question, 'chip');
    chip.type = 'button';
    chip.onclick = () => ask(question);
    $('chips').appendChild(chip);
  }
  $('next').onclick = () => { tip += 1; showTip(); };
  $('save').onclick = addNote;
  $('close').onclick = () => { $('note').hidden = true; };

  showShelf();
  showToday();
  showTip();
  showReview();
  window.NoteMap.drawMap($('map'), notes, openNote);

  // A shared link such as index.html?q=how+do+I+handle+a+refund opens with the answer showing.
  const shared = new URLSearchParams(location.search).get('q');
  if (shared) ask(shared.slice(0, 200));
})();
