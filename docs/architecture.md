# How Aushadhi works

## The parts

```mermaid
flowchart LR
  subgraph Browser
    UI["React panels<br/>ask, plants, tour, map, notes"]
    Garden["3D engine<br/>three.js, plain TypeScript,<br/>flying and walking"]
    Device["Answers on the device<br/>word search, a 4.5 MB reading model,<br/>quotations"]
    Leaf["Plant photo model<br/>runs on the device"]
    Pages["Plant pages<br/>30, one for each plant"]
    Behind["Sources page<br/>kinds of evidence, quiz, all sources"]
  end
  subgraph Server
    API["FastAPI<br/>limits, cache, log without questions"]
    Flow["Answer flow<br/>LangGraph"]
    DB[("PostgreSQL<br/>pgvector + full text")]
  end
  Models["Language and embedding models<br/>chosen by environment variables"]
  Sources["LiverTox and PMC Open Access<br/>official services only"]

  UI -- "question" --> API
  API -- "claims, sources, actions, as they are ready" --> UI
  UI -- "typed calls" --> Garden
  UI --> Leaf
  Pages -- "?plant=neem&ask=1" --> UI
  Garden -. "pictures" .-> Pages
  UI -- "no server, or it failed" --> Device
  Device -- "the same events as the API" --> UI
  DB -. "passages, published once as files" .-> Device
  API --> Flow
  Flow --> DB
  Flow --> Models
  Flow -. "notes, made once and read against their sources" .-> Pages
  Sources -. "data/sources.csv" .-> Behind
  Sources -- "ingestion: licence check, sections, evidence type" --> DB
```

## One question, step by step, with the API

```mermaid
flowchart TD
  Q["Question"] --> Screen{"Screen<br/>rules only, no model"}
  Screen -- "poisoning, severe reaction" --> E["112 first, at once"]
  Screen -- "dose or personal advice" --> R["Explain why not,<br/>suggest a doctor or pharmacist"]
  Screen -- "only 'Brahmi'" --> B["Ask which plant is meant"]
  Screen --> U["Understand<br/>model: English question and intent"]
  U -- "may be an emergency" --> E2["112 notice,<br/>then continue"] --> S
  U --> S["Retrieve<br/>keyword + vector, merged by rank, reranked"]
  S -- "best passage scores too low" --> N["Say that the sources<br/>do not answer; show the closest"]
  S --> A["Answer<br/>model: claims with passage numbers"]
  A --> C{"Check each claim<br/>in code"}
  C -- "cites a passage that was not retrieved,<br/>gives a dose, or names an animal<br/>that was not studied" --> X["Dropped"]
  C -- "passes" --> V["Shown with evidence type and source"]
  V --> G["Garden flies to the plant,<br/>lights the part, opens the ground for a root"]
```

## The same question on the device

The live site has no server for questions, so the browser answers them itself. `web/src/ask/device/index.ts` sends the same events as the API, so the panels cannot
tell the difference, except for one line under the answer that says who found it.

```mermaid
flowchart TD
  Q["Question"] --> Screen{"The same safety rules<br/>data/safety.json"}
  Screen -- "emergency, dose, only 'Brahmi'" --> E["The same replies as the API"]
  Screen --> P["Find the plants named, in three languages"]
  P --> W["Turn everyday words into search words<br/>sugar, शुगर, साखर: blood glucose"]
  W --> S["Score the checked notes and passages<br/>by the share of rare words they cover"]
  S --> R["A small reading model judges<br/>question and text together"]
  R -- "nothing fits" --> N["Say so; show the closest passages"]
  R --> V["Checked notes, and sentences of a source<br/>word for word, with evidence type and source"]
  V --> G["The garden shows the plant and the part"]
```

It cannot summarise or join sources, because nothing on the device writes text. In return, it cannot make up a sentence.

## Walking

| Part | How |
|---|---|
| Where a visitor can go (`walk/floor.ts`) | Every plant, tree and post is a circle, and the pond, the stones and the altar are simple shapes. A step into a circle is pushed out again, so the visitor slides along it |
| The way to a plant (`walk/route.ts`) | A* on a grid of half metres. Grass costs 1.8 times as much as a path, so the way keeps to the paths unless that is a long way round. It never squeezes between two things that touch at a corner |
| Following the way (`walk/walker.ts`) | The walker aims at a point a little ahead, which rounds the corners. A key, a drag or the stick takes over at once |
| One camera | The orbit camera and the eyes of the walker are blended for 1.5 seconds, so that starting a walk is a movement and not a cut |
| Reduced motion | There is no walk to watch: the visitor is there at once |

## Checking several plants at once

`web/src/find/check.ts` uses no model. A unit test reads all notes ahead of time and writes `topics.json`: which note about risks mentions pregnancy, bleeding, blood sugar and so on. It uses
the word lists of the search on the device, and a few words that matter only for risks, such as "teratogenic". The check looks up the chosen plants and situations in that list and shows the notes themselves, with their sources.

- It says when no note about a plant mentions a situation, and that this does not mean it is safe.
- "No note mentions it" must be true. So a second test searches the notes with wider patterns, and fails if a note was missed. It found ten when it was written.
- It never says "you can take these together". It has no data on combinations, only on each plant.
- What a visitor chooses says something about their health. It stays in memory, and a browser test checks that nothing of it is stored or sent.

## Decisions worth knowing

| Decision | Why |
|---|---|
| The garden's actions are built in code from known plants and parts, and checked again in the browser | A model once named plant parts that no passage mentioned |
| The evidence label comes from the database, never from the model | It must not be possible to talk the app into calling a mouse study a trial |
| A claim that cites several passages gets the label of the weakest | Better to understate than overstate |
| Each claim is checked and shown as soon as it is complete | The first words arrive before the answer is finished, but nothing unchecked is ever shown |
| Questions are translated to English before the search; answers are written in the visitor's language | The sources are English, and the reranker reads only English |
| No index on the vectors | 7,554 passages are few enough to compare with every one. An index is faster on millions, but can miss the best match |
| Emergencies are matched by rules before any model runs, and in the browser, before the server is even asked | A model can be slow, down or wrong, and a server can be asleep |
| The safety rules are one file, `data/safety.json`, read by the server and the browser | Two copies would drift apart |
| An answer on the device is quoted, not written | A model small enough for every phone would write worse than the sources do |
| The panel tells the engine which part of the picture it covers | The plant then stands beside the panel, and not behind it |
| A plant has the same leaves and flowers from near and far | It once had fewer, larger leaves from far away. That saved 0.2 ms a frame on the computer named in the README, but the plant changed shape as the camera came closer |
| The tour takes its facts from the checked notes | A guide who tells more than the sources would undo the point of the app |
| Notes on the plant pages are made ahead of time by the same answer flow | They pass the same checks as a live answer, can be read before they are published, and need no server |
| Each section of a plant page searches only its own kinds of evidence | "What studies in people found" cannot be answered from a mouse study |
| Explanations of medical words are quoted from official dictionaries | An explanation written by a model would be one more thing to check, and could not be cited |
| A shared question stands after the `#` of the address | Browsers do not send that part to a server, so a question about someone's health is in no server log |
| The sources page reads `data/sources.csv` itself | The list, the chart and the counts cannot differ from what the app answers from. A unit test compares them with the counts on the plant pages |
| Photographs come after the notes, not before | Risks stay the first thing a visitor reads about a plant. A test failed when the photographs were put first |
| The plant photo model runs in the browser | The photo never leaves the device, and it works without a server |
