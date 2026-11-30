# AI Career Research Assistant

An Express API that researches current job requirements with Tavily Search and uses a LangChain Gemini agent to compare the retrieved evidence with a student's skills and build a four-week learning plan.

## Requirements

- Node.js 20 or newer
- A Gemini API key and a supported model identifier
- A Tavily API key

## Setup

From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, and `TAVILY_API_KEY` in `.env`. Keep real keys in this ignored local file, not in `.env.example` or source code. `PORT` defaults to `3003`.

## Run

```powershell
npm start
```

The service listens at `http://localhost:3003` by default.

## Endpoint

`POST /career/analyze`

Request:

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

`targetRole`, `experienceLevel`, and `location` must be non-empty strings. `currentSkills` must be an array of non-empty strings; an empty array is allowed.

Successful response (`200`):

```json
{
  "response": "Current market requirements: ...\nExisting strengths: ...\nSkill gaps and priorities: ...\nFour-week learning roadmap: ...\nProject recommendations: ...\nSources: ..."
}
```

The answer must distinguish search evidence from recommendations, disclose weak or missing evidence, and cite only URLs returned by Tavily. The application rejects answers with unverified links or missing required sections. Invalid input returns `400`; malformed JSON returns `400`; oversized requests return `413`; and upstream, missing-search, or incomplete-answer failures return `502`. Error responses contain an `error` string. Raw agent history and tool output are never returned.

## Tests

```powershell
npm test
```

The automated tests use a mock agent and do not call Gemini or Tavily. They cover input validation, empty skills, tool-execution evidence, source URL verification, required response sections, and upstream/search failure handling.

After all six Week 1 applications are implemented, run the full test plan with working Gemini and Tavily credentials. Include at least these profiles and scenarios:

1. Backend Developer with Node.js skills.
2. Frontend role with React skills.
3. AI Engineer with an empty skill list.
4. A different target location.
5. Missing target role or malformed skills (HTTP 400).
6. Search failure or no useful results (clear disclosure/error, no fabricated sources).

Inspect server logs to confirm Tavily actually ran, and verify returned source URLs against the retrieved results.
