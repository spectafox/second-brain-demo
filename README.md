# Company Second Brain (demo)

Ask a company anything: procedures, onboarding, policies, numbers, or who to call. An AI answers from the company's linked notes, shows which notes it used, and says so when it had to work something out.

**Try it:** https://blakelearninglabs.com/second-brain

Juniper Bay Home Services is a made-up company. Every name, number, email and phone number is invented.

## How it answers
1. The AI gets all 29 notes and a short set of rules: use the notes, show the math, never invent a number.
2. Every answer carries one of three labels: **Straight from the notes**, **Worked out from the notes** or **Not in the notes**.
3. The server checks the reply. It can't claim "from the notes" unless it names a real note.
4. Contact cards come from the staff list, never from the AI, so a phone number can't be made up.
5. The notes it used light up on the map.

## The map
Notes cluster by department. Each small dot around a note is one real fact from it, so hovering a dot opens the note at that line. Positions are worked out once, before drawing, so nothing drifts.

If the AI is busy or over its daily limit, a plain keyword search answers instead.

## Keeping it cheap and safe
- **Daily cap** for everyone together, and a per-visitor limit each minute.
- **Repeat questions** are served from a saved answer for a day.
- **Anything a visitor teaches it** stays in their browser.

## What's here
| File | What it does |
|---|---|
| `public/notes.js` | The made-up company's notes and staff |
| `public/site-nav.js` | The top bar, with links back to blakelearninglabs.com |
| `public/app.js` | The page: ask, map, note cards, teach it something |
| `public/search.js` | Keyword search, used for the examples and as the backup |
| `worker/ask.js` | The AI's rules, the limits and the saved answers |
| `worker/reply.mjs` | Checks the AI's reply before anyone sees it |
| `test/` | Tests for the search, the notes and the reply check |

## Run it
- **Without AI:** open `public/index.html`. Keyword search answers.
- **With AI:** `npm run dev` with a Cloudflare account (uses its Workers AI allowance).
- **Tests:** `npm test`

## Why I built it
New hires lose hours hunting for the one person who knows. One set of notes they can question fixes much of that. I use a bigger private version every day.

Built by Daniel Blake with AI coding agents, [Blake Learning Labs](https://blakelearninglabs.com). All rights reserved.
