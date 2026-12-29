# Demo, 90 seconds

Before you start: open the site, let the garden grow, close all panels. Ask one question beforehand, so that the reading model (4.5 MB) is already loaded. The live site is
enough: it answers without a server. Say so, because it is one of the interesting parts.

| Seconds | Do | Say |
|---|---|---|
| 0–8 | Drag once around the pond | "This is Aushadhi, a 3D garden of 30 Indian medicinal plants. Ask a question, and the garden shows you the answer and its source." |
| 8–32 | Click "Does ashwagandha help people sleep?" above the yellow bar | "The camera flies to the plant. Each finding carries its kind of evidence, and tests in people stand first. My browser found this: no language model, and the question was not sent anywhere." |
| 32–45 | Open "Read the source" under a quotation | "This is the exact passage, with the sentence marked, its licence and the link. A quotation cannot be made up. With a server, a language model writes the answer instead, and code drops every sentence that cites something the search did not return." |
| 45–55 | Ask "My child swallowed neem oil" | "112 before anything else. These are rules, not a model, and they do not wait for a server." |
| 55–72 | Press Walk, hold W, then click a plant | "You can walk through it. The way is an A* search that prefers the paths, and the tour uses the same walker." |
| 72–90 | Open "How well does it answer?" | "150 test questions, 50 of them held out. On the device, the honest number is 28 of 36, from the first time I asked them. After fixes it is 36 of 36, but by then I had seen the failures. Next I would have a person grade the answers." |

**With 30 more seconds**, choose one:

- *Plants*, then *Check my plants*: choose turmeric and ginger, and "A blood thinner". "This is not a model. It is an index of checked notes, and it also says where the sources are silent. The choice never leaves
  this page."
- *Sources*, then the quiz. "This sentence sounds certain. Nobody tested it in people. That is why every note has a circle."

**If someone asks what went wrong:** three good stories.

- A browser test asked about a child who swallowed neem oil, and 112 did not appear. The rule wanted a word such as "accidentally". Now a child who has swallowed something is enough,
  in three languages, and "what happens *if* a child swallows it" is still answered.
- The small local model wrote Hindi that called turmeric "तूर", which is pigeon pea. So the server has a list of languages each model may write, and says so for the others.
- Every note on the plant pages had a real source and passed the automatic checks, and still 3 in 10 were rejected when each one was read against its source.
