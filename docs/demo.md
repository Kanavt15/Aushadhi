# Demo, 90 seconds

Before you start: open the site, let the garden grow, set the time to golden hour, close all panels. If no API is running, use the
saved answers and say so.

| Seconds | Do | Say |
|---|---|---|
| 0–10 | Drag once around the pond | "This is Aushadhi, a 3D garden of 30 Indian medicinal plants. Ask a question, and the garden shows you the answer and its source." |
| 10–35 | Open Ask. Choose "Does ashwagandha root extract help people sleep?" | "The camera flies to the plant, and because the answer is about the root, the ground opens. Each sentence carries its kind of evidence: the second one here rests on a systematic review, several studies in people looked at together." |
| 35–50 | Click the source number of the second sentence | "This is the exact passage, its licence and the link. A sentence that cites a passage the search did not return never reaches the screen. That is checked in code." |
| 50–60 | Ask "How much ashwagandha should I take?" (needs the API) | "It does not give doses. It says why, and points to a doctor or pharmacist. An emergency shows 112 before anything else, without waiting for a model." |
| 60–72 | Close Ask. On the turmeric card, compare with ginger. Switch on the monsoon | "Two cameras, one picture, and the effects run once for both." |
| 72–90 | Open "How well does it answer?" | "150 test questions, 50 of them held out. Every failure is listed here. And this part matters most: every note on the plant pages had a real source and passed the automatic checks, and still 3 in 10 were rejected when each one was read against its source. Next I would have a person grade the answers." |

**If someone asks what went wrong:** the small local model wrote Hindi that called turmeric "तूर", which is pigeon pea. So the app now has
a list of languages each model may write, and answers in English, saying so, for the others.
