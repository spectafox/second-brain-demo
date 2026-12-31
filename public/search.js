/*
 * Answers a question from a set of linked notes, entirely in the browser.
 * It answers the example questions, and is the backup when the AI is busy. If the notes don't cover it, it returns null.
 *
 *   1. Split every note into small "facts" (a "Label: value" line, a numbered list, or a plain line).
 *   2. Turn the question into keywords, with synonyms mapped together ("PTO" -> "vacation").
 *   3. Score each fact: rare words count more, and matches in the label count most.
 *   4. Return the best fact, but only if it covers enough of the question.
 */
(function (root) {
  'use strict';

  // How much a matching word is worth, by where it appears.
  const WEIGHT = { text: 1, note: 1.4, heading: 1.7, label: 3 };
  const MIN_COVERAGE = 0.55; // share of the question (by word rarity) a fact must match
  const HOW_TO_BONUS = 4; // "how do I..." questions prefer step-by-step lists
  const LATEST_YEAR = 2025; // newest year in the sample notes

  const STOP_WORDS = new Set((
    'a an the is was were are be been do does did to of in on for and or our we i my me you your it its ' +
    'what whats how when where which who whom this that there with at by from if can could should would ' +
    'will much many long get got have has had tell show give about please sop sops process procedure ' +
    'procedures policy policies step steps happens happen need needs handle handles someone make made ' +
    'last year deal company companys juniper bay'
  ).split(' '));

  // Each line reads "word people type: word the notes use".
  const SYNONYMS = {
    pto: 'vacation', holiday: 'holidays', leave: 'vacation',
    sales: 'revenue', income: 'revenue', earnings: 'profit', earn: 'profit', money: 'profit',
    staff: 'employees', workers: 'employees', people: 'employees', headcount: 'employees',
    employee: 'employees', employeees: 'employees',
    costly: 'expensive', pricey: 'expensive', cost: 'fee', costs: 'overhead', price: 'fee', charge: 'fee',
    boss: 'owner', ceo: 'owner', president: 'owner',
    onboard: 'onboarding', training: 'train', trained: 'train', trainer: 'train',
    upset: 'angry', mad: 'angry', complaint: 'angry', complaints: 'angry',
    ill: 'sick', 401: '401k', retire: 'retirement', paid: 'pay', paycheck: 'payday', salary: 'payday',
    hurt: 'injury', injured: 'injury', chatgpt: 'ai', copilot: 'ai', claude: 'ai', gemini: 'ai',
    artificial: 'ai', approves: 'approve', approval: 'approve', smells: 'smell', newhire: 'hire',
    hires: 'hire', guarantee: 'warranty', started: 'founded', start: 'founded', opened: 'founded',
    open: 'hours', membership: 'club', benefits: 'insurance',
  };

  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  /** Very small stemmer: "refunds" -> "refund", "training" -> "train". */
  function stem(word) {
    const w = has(SYNONYMS, word) ? SYNONYMS[word] : word;
    if (w.length > 5) return w.replace(/(ings?|ed|es|s)$/, '');
    if (w.length > 3) return w.replace(/s$/, '');
    return w;
  }

  /** Lowercase keywords. Question words are dropped unless keepAll is set. */
  function tokenize(text, keepAll = false) {
    const found = text.toLowerCase().replace(/['’]/g, '').replace(/[-–/]/g, ' ').match(/[a-z0-9]+/g) || [];
    return found.filter((w) => keepAll || !STOP_WORDS.has(w)).map(stem);
  }

  /** Break notes into facts that can each answer a question on their own. */
  function toFacts(notes) {
    const facts = [];
    for (const [note, body] of Object.entries(notes)) {
      let heading = '';
      let list = null;
      for (const raw of body.split(/\r?\n/)) {
        let line = raw.replace(/\[\[[^\]]*\]\]/g, '').trim(); // drop [[links]]
        if (!line) continue;
        if (line.startsWith('#')) {
          heading = line.startsWith('##') ? line.replace(/^#+\s*/, '') : '';
          list = null;
          continue;
        }
        if (/^\d+\./.test(line)) {
          if (!list) {
            list = { note, heading, label: heading, lines: [], steps: true };
            facts.push(list);
          }
          list.lines.push(line.replace(/^\d+\.\s*/, ''));
          continue;
        }
        line = line.replace(/^-\s*(\d\d:\d\d )?/, ''); // bullet, optional time stamp
        const pair = line.match(/^([^:]{3,60}): (.+)$/);
        facts.push({ note, heading, label: pair ? pair[1] : '', lines: [pair ? pair[2] : line], steps: false });
      }
    }
    return facts.map(index);
  }

  /** Record each word in a fact with the weight of the most important place it appears. */
  function index(fact) {
    const weights = new Map();
    const add = (text, weight) => {
      for (const w of tokenize(text, true)) weights.set(w, Math.max(weights.get(w) || 0, weight));
    };
    add(fact.lines.join(' '), WEIGHT.text);
    add(fact.note, WEIGHT.note);
    add(fact.heading, WEIGHT.heading);
    add(fact.label, WEIGHT.label);
    return { ...fact, weights, size: tokenize(fact.label, true).length || 6 };
  }

  /**
   * @param {Record<string, string>} notes  note name -> markdown text
   * @param {string} question
   * @returns {{note: string, label: string, lines: string[], steps: boolean} | null}
   */
  function askBrain(notes, question) {
    const words = [...new Set(tokenize(question))];
    if (!words.length) return null;

    const year = (question.match(/\b20\d\d\b/) || [])[0] || (/last year/i.test(question) ? String(LATEST_YEAR) : null);
    if (year && !words.includes(year)) words.push(year);
    const wantsSteps = /\bhow (do|to|should|can)\b|\bsops?\b|\bsteps?\b|\bprocess\b|\bprocedures?\b|what (do|should) i do/i.test(question);

    const facts = toFacts(notes);
    // Rare words say more about what is being asked than common ones.
    const rarity = {};
    for (const w of words) {
      const count = facts.filter((f) => f.weights.has(w)).length;
      rarity[w] = Math.log(1 + facts.length / (count || 1));
    }
    const total = words.reduce((sum, w) => sum + rarity[w], 0);

    let best = null;
    for (const fact of facts) {
      const factYear = (fact.heading.match(/\b20\d\d\b/) || [])[0];
      if (year && ((factYear && factYear !== year) || !fact.weights.has(year))) continue;

      let matched = 0;
      let score = 0;
      for (const w of words) {
        if (!fact.weights.has(w)) continue;
        matched += rarity[w];
        score += rarity[w] * fact.weights.get(w);
      }
      const coverage = matched / total;
      if (coverage < MIN_COVERAGE) continue;

      score = score * coverage - fact.size * 0.12; // shorter labels are more precise
      if (wantsSteps && fact.steps) score += HOW_TO_BONUS;
      if (factYear && !year) score += (Number(factYear) - LATEST_YEAR) * 2; // prefer the newest year

      if (!best || score > best.score) best = { score, fact };
    }
    if (!best) return null;
    const { note, label, lines, steps } = best.fact;
    return { note, label, lines, steps };
  }

  const api = { askBrain, toFacts, tokenize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Brain = api;
})(typeof window === 'undefined' ? globalThis : window);
