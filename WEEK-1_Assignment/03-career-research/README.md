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

## Optional bonus: weeks available

The request may include `weeksAvailable`, an integer from 1 to 12. It is validated before the agent runs (`400` otherwise). The roadmap section then covers exactly that many weeks; when omitted, the four-week roadmap required by the assignment is produced.

## Tests

```powershell
npm test
```

The automated tests use a mock agent and do not call Gemini or Tavily. They cover input validation, empty skills, tool-execution evidence, source URL verification, required response sections, and upstream/search failure handling.

## Live test evidence

Every request below was sent to the running server (`npm start`) with a real Gemini model and Tavily search; nothing is mocked. Full request and response bodies, status codes, headers and timings are in [evidence/responses.json](evidence/responses.json), and [evidence/screenshots/00-summary.png](evidence/screenshots/00-summary.png) gives an overview.

| # | Case (screenshot) | Expected | Actual | Time | Result |
| ---: | --- | :---: | :---: | ---: | :---: |
| 1 | [Frontend developer with React skills](evidence/screenshots/01-frontend-india.png) | 200 | 200 | 15.0 s | ✅ |
| 2 | [Backend developer with Node.js skills](evidence/screenshots/02-backend-india.png) | 200 | 200 | 26.7 s | ✅ |
| 3 | [AI Engineer with no AI skills](evidence/screenshots/03-ai-engineer-beginner.png) | 200 | 200 | 16.7 s | ✅ |
| 4 | [Different location (Singapore)](evidence/screenshots/04-backend-singapore.png) | 200 | 200 | 17.3 s | ✅ |
| 5 | [Validation: missing target role](evidence/screenshots/05-missing-role.png) | 400 | 400 | 5 ms | ✅ |
| 6 | [Search failure (invalid Tavily key)](evidence/screenshots/06-search-failure.png) | 502 | 502 | 27.5 s | ✅ |
| 7 | [Bonus: 6 weeks available](evidence/screenshots/07-bonus-six-weeks.png) | 200 | 200 | 16.1 s | ✅ |
| 8 | [Validation: invalid weeksAvailable](evidence/screenshots/08-bonus-invalid-weeks.png) | 400 | 400 | 3 ms | ✅ |

The server log captured during these requests is [evidence/logs/server.log](evidence/logs/server.log) (screenshot: [00-tool-logs.png](evidence/screenshots/00-tool-logs.png)). Each `--- request` line is followed by the tools the agent actually executed and their inputs. The search-failure case ran against a second instance started with an invalid Tavily key; its log is [evidence/logs/server-search-failure.log](evidence/logs/server-search-failure.log).

AI-generated wording differs between runs; the facts checked by each case should not.
