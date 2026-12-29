# How Aushadhi works

## The parts

```mermaid
flowchart LR
  subgraph Browser
    UI["React panels<br/>ask, compare, voice, photo"]
    Garden["3D engine<br/>three.js, plain TypeScript"]
    Leaf["Plant photo model<br/>runs on the device"]
    Saved["Five saved answers"]
    Pages["Plant pages<br/>30, one for each plant"]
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
  UI -. "API away" .-> Saved
  API --> Flow
  Flow --> DB
  Flow --> Models
  Flow -. "notes, made once and read against their sources" .-> Pages
  Sources -- "ingestion: licence check, sections, evidence type" --> DB
```

## One question, step by step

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

## Decisions worth knowing

| Decision | Why |
|---|---|
| The garden's actions are built in code from known plants and parts, and checked again in the browser | A model once named plant parts that no passage mentioned |
| The evidence label comes from the database, never from the model | It must not be possible to talk the app into calling a mouse study a trial |
| A claim that cites several passages gets the label of the weakest | Better to understate than overstate |
| Each claim is checked and shown as soon as it is complete | The first words arrive before the answer is finished, but nothing unchecked is ever shown |
| Questions are translated to English before the search; answers are written in the visitor's language | The sources are English, and the reranker reads only English |
| No index on the vectors | 7,554 passages are few enough to compare with every one. An index is faster on millions, but can miss the best match |
| Emergencies are matched by rules before any model runs | A model can be slow, down or wrong |
| Notes on the plant pages are made ahead of time by the same answer flow | They pass the same checks as a live answer, can be read before they are published, and need no server |
| Each section of a plant page searches only its own kinds of evidence | "What studies in people found" cannot be answered from a mouse study |
| The plant photo model runs in the browser | The photo never leaves the device, and it works without a server |
