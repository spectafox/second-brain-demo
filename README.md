# Company Second Brain (demo)

Ask a company anything: procedures, onboarding, policies, numbers. It finds the answer in linked notes and says "not in the notes" instead of guessing.

**Try it:** https://blakelearninglabs.com/second-brain

Juniper Bay Home Services is a made-up company. Every name and number in the notes is invented.

## How the search works
1. Splits every note into small facts: a "Label: value" line, a numbered list, or a plain line.
2. Turns the question into keywords and maps synonyms ("PTO" means vacation).
3. Scores each fact. Rare words count more, and a match in the label counts most.
4. Answers only if the fact covers enough of the question. Otherwise it says it doesn't know.

## What's here
| File | What it does |
|---|---|
| `src/search.js` | The question-answering engine |
| `src/graph.js` | The map of how notes link, drawn on a canvas |
| `src/app.js` | The page: ask, browse, add a note |
| `src/notes.js` | The made-up company's notes |
| `test/search.test.js` | Tests for the search and links |

No libraries and no server. Open `index.html` to run it, or `npm test` to run the tests.

## Why I built it
New hires lose hours hunting for the one person who knows. One searchable set of notes fixes much of that. I use a bigger private version every day.

Built by Daniel Blake with AI coding agents, [Blake Learning Labs](https://blakelearninglabs.com). All rights reserved.
