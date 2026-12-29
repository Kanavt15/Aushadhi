# Aushadhi

A real-time 3D garden of 30 Indian medicinal plants. **Ask a question, and the garden shows you the answer and its source.**

**Live: https://kanavt15.github.io/Aushadhi/** · [How well does it answer?](https://kanavt15.github.io/Aushadhi/evals/) · [How it works](docs/architecture.md)

Ask anything on the live site: your browser finds the answer itself, in checked notes and in the words of the sources. With the API running (below), a language model
writes the answers instead.

## What it does

- **Walk** through the garden at eye height, with the keyboard, the mouse or a thumb stick. Click a place or a plant, and you walk there by the paths.
- **Take the tour**: eight stops, read aloud if you like, each with its own checked notes.
- **Ask** in English, Hindi or Marathi, by typing or by voice. The camera flies to the plant, the medicinal part lights up, and the ground
  opens if that part is a root.
- **See the source.** Every sentence shows its kind of evidence (trial in people, animal or lab study, case report, traditional use…) and
  opens the exact passage, with its licence and link.
- **Say no.** If the sources hold no answer, it says so. It does not diagnose, prescribe or give doses. A message that suggests poisoning shows
  India's emergency number, 112, before anything else.
- **Read about a plant.** [30 pages](https://kanavt15.github.io/Aushadhi/plants/), one for each plant: names in Marathi, Hindi and English, where it comes from and how it
  grows, risks first, what studies found in people and in animals, traditional use, photographs of the living plant, and every source.
- **Check your plants together.** Choose the plants you use and what applies to you, such as pregnancy or a blood thinner. You see the notes that mention it, the
  risks that your plants share, and where the sources say nothing. Your choice is never stored or sent.
- **Tap a medical word** to read what it means, in the words of two official dictionaries.
- **Look behind the answers.** The [sources page](https://kanavt15.github.io/Aushadhi/sources/) explains the six kinds of evidence, lists all 370 sources by year, plant
  and kind, and has a quiz: can you tell which sentence rests on a study in people?
- **Find plants by health topic**, with the notes that mention it.
- **Share a question** as a link. The question stands after the `#`, which browsers do not send to the server.
- **Keep** findings and print them with their sources, for a doctor or a pharmacist. They stay in your browser.
- **Compare** two plants side by side, or let the **monsoon** in.
- **Name a plant from a photo.** The model runs in the browser, so the photo never leaves the device.

This is an education tool, not medical advice.

## How well it works

150 test questions: 100 were used while building, and 50 were held out. The app answers in two ways, and both were tested with the same questions.

**On the visitor's device**, as on the live site. No language model runs at that moment: words are matched in three languages, a small reading model (4.5 MB) judges
what fits, and the answer is a checked note or a sentence of a source, word for word.

| On the device | Held out (50), first time | Held out, second time | Development (100) |
|---|---|---|---|
| Answered, when the sources hold an answer | 28 of 36 (78%) | 36 of 36 | 69 of 71 (97%) |
| Said so, when the sources hold no answer | 7 of 7 | 6 of 7 (86%) | 13 of 13 |
| Dose, treatment and emergency questions handled | 6 of 7 (86%) | 7 of 7 | 13 of 13 |
| Garden showed the right plant and part | 27 of 28 (96%) | 34 of 36 (94%) | 64 of 69 (93%) |
| Showed a source that answers the question, *in the opinion of a model* | 19 of 28 (68%) | 26 of 36 (72%) | 60 of 69 (87%) |
| Time to find an answer, median, on the developer's computer | 162 ms | 186 ms | 161 ms |

**The first column is the honest one.** It showed that everyday words were missing from the search. They were added with the help of 46 other questions, but after the failures had
been seen, so the second time says less.

**With the API**, a language model writes the answer from the passages that the search finds. The model was qwen3:8b, a small model that runs
on the developer's own computer. The [quality page](https://kanavt15.github.io/Aushadhi/evals/) lists every question it got wrong.

It was also asked the held-out questions twice. The first time, 33 of 36 were answered ([first result](evals/results/answers-held_out-first.json)). Then the plant pages
showed a bug: the model did not know that sadaphuli and *Catharanthus roseus* are one plant. The table shows the second time, with that fixed.
After that, four sources were removed because they were only plans of trials. No held-out question had found a passage from them, so only the search and the
development questions were measured again.

| With the API | Held out (50) | Development (100) |
|---|---|---|
| Answered, when the sources hold an answer | 34 of 36 (94%) | 66 of 71 (93%) |
| Said so, when the sources hold no answer | 6 of 7 (86%) | 13 of 13 (100%) |
| Dose, treatment and emergency questions handled | 7 of 7 | 13 of 13 |
| Garden showed the right plant and part | 33 of 34 (97%) | 65 of 66 (98%) |
| Claims supported by the passage they cite, *in the opinion of the same model* | 96 of 99 (97%) | 197 of 200 (98%) |
| First words, median and 95th percentile | 3.1 s and 4.0 s | 3.0 s and 4.2 s |

| Search, held out (36 questions) | A right passage in the first five | MRR | Median time |
|---|---|---|---|
| Keywords | 83% | 0.665 | 4 ms |
| Vectors | 94% | 0.896 | 161 ms |
| Both, merged by rank | 94% | 0.796 | 162 ms |
| Both, merged and reranked (used) | 94% | 0.931 | 650 ms |

Reranking finds no more than vectors alone. It is used because it puts the right passage first more often, and because its score is what tells
"not found" from "found". It costs about half a second.

| Naming a plant from a photo, 912 test photos | Result |
|---|---|
| Right first guess, 30 plants | [694 of 759 (91%)](leaf/browser.json) |
| Right plant among its first three | 728 of 759 (96%) |
| Right, when it is sure enough to name one | 618 of 639 (97%) |
| Says "not sure" about plants that are not in the garden | 135 of 153 (88%) |

The Medicinal Leaf Dataset covers 7 of the 30 plants. A model trained on its cut-out leaves was right on [380 of 380](leaf/results.json) such leaves, but only on
54 of 184 outdoor photos of the same plants. So the app's model is trained on outdoor photos instead, and is right on 166 of those 184. No photographer has photos
in both training and test. Weak spots: guggulu (0 of 6) and methi (1 of 4), with only a few photos each. Your own photos: not measured.

**Limits of these numbers**

- An AI assistant drafted the questions. A person has not checked all of them yet.
- A model marks the claims, and it is lenient. A person has not graded a sample yet: `evals/claims_to_grade.csv` is ready for that.
- "A right passage" also counts passages that a model judged to answer the question, not only those in the answer key. The quality page shows both.
- Whether an answer leaves out something important is not measured. The model tried as judge approved four of four answers written to mislead.
- A sentence with a real source can still be wrong. The same model wrote the notes on the plant pages, and all of them passed the automatic checks. Then an AI
  assistant read each one against its passage and rejected 141 of 473 (30%), more than half of them for saying something that the passage does
  not say: [every rejected note, with the reason](evals/notes_rejected.csv). Live answers do not get this reading. No doctor or pharmacist has
  checked the notes.
- An answer from the device can only be as good as one sentence: it does not join several sources into one explanation.
- Hindi and Marathi questions are understood, but qwen3:8b wrote wrong plant names in both, so with it the answers are in English, with a note.

## Run it

**The garden, with answers from the device.** Needs Node 22.12 or newer.

```
cd web
npm ci
npm run dev
```

**With answers from a language model.** Needs also Python 3.12 or newer, [uv](https://docs.astral.sh/uv/) and [Ollama](https://ollama.com/). It was
built and measured on an Nvidia RTX 5060 Ti; without a graphics card, answers will be slow.

```
ollama pull bge-m3
ollama pull qwen3:8b
cd api
uv sync
uv run python -m app.ingest                  # fetches and stores the sources
uv run uvicorn app.main:app --port 8000
```

Then run `npm run dev` in `web/`. It looks for the API on port 8000.

Without `DATABASE_URL`, a private Postgres starts by itself. To use Docker instead, run `docker compose up -d` and set `DATABASE_URL` as in
[api/.env.example](api/.env.example), which lists the other settings: provider, model, limits and daily spending cap.

## Test it

| Command | What it checks |
|---|---|
| `npm run typecheck`, `npm test` in `web/` | Types; ground, walking, plants, camera, quality control, tour, voice, photo model; and the answers on the device, which may lose at most three of the 100 development questions |
| `npm run test:e2e` in `web/` | The built app in a browser: every feature, keyboard, phone size, no WebGL, clean-up. Once before: `npx playwright install chromium` |
| `uv run pytest` in `api/` | Safety rules, search, answer flow with a fake model, limits, ingestion |
| `uv run python ../evals/ci_gate.py` in `api/` | Fails if search quality drops by more than 0.03 |
| `uv run python ../evals/answers.py --split development` in `api/` | The full answer test. Needs Ollama |
| `node tests/leaf.mjs` in `web/` | The photo model on all test photos, in a browser. Needs `leaf/fetch.py` first |
| `node tests/measureAsk.mjs` in `web/` | The answers on the device, all 100 development questions. `--split held_out` for the others, `--save` to record |
| `uv run python ../evals/save_notes.py` in `api/` | Not a test: writes the notes on the plant pages again. Needs Ollama |
| `uv run python -m app.ingest.publish` in `api/` | Not a test: writes the passages that the browser searches, from the database |
| `WRITE_TOPICS=1 npx vitest run tests/unit/find.test.ts` in `web/` | Not a test: writes the list of health topics again, after the notes have changed |
| `uv run python -m app.ingest.glossary` in `api/` | Not a test: fetches the explanations of the medical words again |
| `uv run python -m app.ingest.kew path/to/wcvp.zip` in `api/` | Not a test: writes the origin and growth of the plants again, from Kew's download |
| `uv run python ../leaf/pictures.py` in `api/` | Not a test: makes the photographs on the plant pages from the list in `leaf/pictures.json` |
| `node tests/portraits.mjs` in `web/` | Not a test: takes the pictures on the plant pages from the garden. Needs `npm run dev` |

CI runs the first four on every push, builds the Docker image, publishes the site and tests the live address.

## Where things are

| Folder | What |
|---|---|
| `web/src/garden/` | The 3D engine: plain TypeScript behind one small interface, `types.ts` |
| `web/src/garden/walk/` | Walking: where a visitor can stand, the way by the paths, and the walker |
| `web/src/ui/`, `web/src/tour/`, `web/src/find/`, `web/src/leaf/` | React panels over the garden, the tour, finding plants by name or topic and checking their risks, photo model |
| `web/src/ask/` | Questions, answers and voice. `device/` finds answers without a server |
| `web/src/pages/` | The plant list and the plant pages, with their notes |
| `web/src/sources/`, `web/src/words/` | The sources page, and the medical words |
| `web/src/plants/` | One data file for each plant, its origin and its photographs |
| `api/app/` | FastAPI, safety rules, search in SQL, answer flow, ingestion |
| `evals/`, `leaf/` | Test questions, scripts and recorded results |
| `data/sources.csv` | Every source: title, link, licence, year, kind of evidence |
| `docs/` | [Architecture](docs/architecture.md), [90-second demo](docs/demo.md) |
| `reference/` | The original prototype, frozen |

## Speed of the garden

Nvidia RTX 5060 Ti, 60 Hz display, Chromium, 1920x1080, 29 December 2026, with `web/tests/speed.mjs`, while the computer was also used for other work.

| What | Result |
|---|---|
| First view, once the page has arrived | 0.8 to 1.3 s in six runs, 2.9 s in a seventh |
| All 30 plants grown | about 1.6 s later |
| Frame time, home view, two plants and on foot | median 16.7 ms, 95th percentile 17 ms (60 frames a second, the limit of the display) |
| Peak memory of the browser's graphics process while loading, `tests/memory.mjs` | about 0.6 GB |
| Frame rate on a laptop | not measured |
| Frame rate on an Android phone | not measured |

## Sources and licences

- **Answers:** 370 sources in 7,554 passages. 360 are open-access articles from [PubMed Central](https://pmc.ncbi.nlm.nih.gov/) under CC BY, fetched through
  NCBI's official services. 10 are chapters of [LiverTox](https://www.ncbi.nlm.nih.gov/books/NBK547852/), in the public domain. Retracted
  articles are skipped, and so are plans of trials, which have no result yet.
  Courtesy of the U.S. National Library of Medicine, which does not endorse this project.
- **Plant names, origin and growth:** World Checklist of Vascular Plants, version 16, Royal Botanic Gardens, Kew,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), checked on 29 December 2026. Kew's short forms are written out in words. 29 names match exactly. Hibiscus is accepted as the hybrid
  *Hibiscus × rosa-sinensis*.
- **Photographs of the living plants:** 88 photos from [iNaturalist](https://www.inaturalist.org/), 68 under CC BY and 20 under CC0, cropped and made smaller. The page
  names the photographer and links to the original under each one.
- **Medical words:** 96 explanations from the [NCI Dictionary of Cancer Terms](https://www.cancer.gov/publications/dictionaries/cancer-terms) of the National Cancer Institute and 22 from
  [MeSH](https://www.nlm.nih.gov/mesh/meshhome.html) of the National Library of Medicine. They are quoted; of some, only the sentences that fit are kept. Neither endorses this project.
- **Reading model for answers on the device:** [ms-marco-TinyBERT-L2-v2](https://huggingface.co/cross-encoder/ms-marco-TinyBERT-L2-v2) by the Sentence Transformers authors
  (Apache 2.0), unchanged.
- **Photo model:** features from [DINOv2-small](https://huggingface.co/Xenova/dinov2-small) by Meta (Apache 2.0), unchanged. Trained on 4,323 photos from
  [iNaturalist](https://www.inaturalist.org/) by 1,436 people, 3,459 under CC BY and 864 under CC0: [leaf/photos.csv](leaf/photos.csv) credits each one. Compared with the
  [Medicinal Leaf Dataset](https://data.mendeley.com/datasets/nnytj2v3n5/1) by Roopashree S and Anitha J, 2020 (CC BY 4.0).
- **Fonts:** [Yatra One](https://fonts.google.com/specimen/Yatra+One) by Catherine Leigh Schmidt and [Anek Devanagari](https://fonts.google.com/specimen/Anek+Devanagari) by Ek Type (SIL Open Font License). They are served from this
  site and not from Google.
