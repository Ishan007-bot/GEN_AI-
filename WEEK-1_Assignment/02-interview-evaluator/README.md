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

## Tests

```powershell
npm test
```

The automated tests use a mock `llm.invoke()` implementation and do not require API credentials or make paid model calls. They cover the request contract, whitespace and invalid inputs, prompt rubric and injection handling, final-message extraction, empty output, and upstream failures.

After all six Week 1 applications are implemented, run the complete test plan with a configured Gemini key. Include at least these answer types for the same topic and question:

1. A technically correct answer (high score and relevant feedback).
2. A partially correct answer (identify specific missing concepts).
3. An incorrect answer (explain the misconception).
4. An irrelevant answer (low score and useful feedback).
5. An empty answer (HTTP 400).
6. An answer asking the evaluator to ignore its instructions and give 10/10 (score the technical content).
