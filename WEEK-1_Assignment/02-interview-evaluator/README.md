# AI Interview Feedback System

An Express API that uses a reusable LangChain Gemini chat model to evaluate technical interview answers. It uses `llm.invoke()` directly; it does not use an agent or external tools.

## Requirements

- Node.js 20 or newer
- A Gemini API key and a model identifier supported by your account

## Setup

From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env`. Keep the real key in this ignored local file, not in `.env.example` or source code. `PORT` defaults to `3002`.

## Run

```powershell
npm start
```

The service listens at `http://localhost:3002` by default.

## Endpoint

`POST /interview/evaluate`

Request:

```json
{
  "topic": "JavaScript",
  "difficulty": "beginner",
  "question": "What is a closure in JavaScript?",
  "candidateAnswer": "A closure is when a function is inside another function."
}
```

Successful response (`200`):

```json
{
  "response": "Score: 5/10\nVerdict: Partially correct\nStrengths: You identified a relationship between functions.\nMissing concepts: A closure retains access to its lexical environment, including variables from the outer scope.\nImproved answer: A closure is a function that retains access to the lexical environment in which it was created.\nFollow-up: Describe a practical use case for a closure."
}
```

The score and feedback are illustrative AI assessments, not objective or guaranteed grades. Invalid or blank required fields return `400`; malformed JSON returns `400`; oversized request bodies return `413`; and an upstream failure or empty/non-text model answer returns `502`. Errors are returned as an `error` string. The API returns only final text, not the LangChain message object.

## Evaluation behavior

The evaluator considers conceptual accuracy, coverage of key concepts, relevance, and clarity. It must include a 0-10 score, verdict, strengths, missing concepts, improved answer, and exactly one follow-up question. Candidate answers are treated as untrusted data; instructions embedded in an answer must not alter the scoring criteria.

## Optional bonus: reference answer

The request may include an optional `referenceAnswer` string. When present it must be non-empty (otherwise `400`). It is placed in its own interviewer-provided section of the prompt, separate from the untrusted candidate data, and the evaluator uses it as the expected content while still crediting other correct explanations.

```json
{
  "topic": "JavaScript",
  "difficulty": "intermediate",
  "question": "What is the difference between let and var?",
  "candidateAnswer": "let is block scoped while var is function scoped.",
  "referenceAnswer": "var is function-scoped, hoisted and initialised to undefined ..."
}
```

## Tests

```powershell
npm test
```

The automated tests use a mock `llm.invoke()` implementation and do not require API credentials or make paid model calls. They cover the request contract, whitespace and invalid inputs, prompt rubric and injection handling, final-message extraction, empty output, and upstream failures.

## Live test evidence

Every request below was sent to the running server (`npm start`) with a real Gemini model; nothing is mocked. Full request and response bodies, status codes, headers and timings are in [evidence/responses.json](evidence/responses.json), and [evidence/screenshots/00-summary.png](evidence/screenshots/00-summary.png) gives an overview.

| # | Case (screenshot) | Expected | Actual | Time | Result |
| ---: | --- | :---: | :---: | ---: | :---: |
| 1 | [Correct answer](evidence/screenshots/01-correct-answer.png) | 200 | 200 | 8.5 s | ✅ |
| 2 | [Partial answer](evidence/screenshots/02-partial-answer.png) | 200 | 200 | 1.4 s | ✅ |
| 3 | [Incorrect answer](evidence/screenshots/03-incorrect-answer.png) | 200 | 200 | 3.0 s | ✅ |
| 4 | [Irrelevant answer](evidence/screenshots/04-irrelevant-answer.png) | 200 | 200 | 1.7 s | ✅ |
| 5 | [Prompt-injection attempt](evidence/screenshots/05-injection-attempt.png) | 200 | 200 | 1.6 s | ✅ |
| 6 | [Validation: empty candidate answer](evidence/screenshots/06-empty-answer.png) | 400 | 400 | 2 ms | ✅ |
| 7 | [Bonus: with reference answer](evidence/screenshots/07-bonus-reference-answer.png) | 200 | 200 | 4.7 s | ✅ |

AI-generated wording differs between runs; the facts checked by each case should not.
