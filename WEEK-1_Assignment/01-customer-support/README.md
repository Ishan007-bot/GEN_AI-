# AI Customer Support Assistant

An Express API that drafts customer support replies using Gemini and the company's fixed policies. It does not approve refunds, promise compensation, or create policy exceptions.

## Requirements

- Node.js 20 or newer
- A Gemini API key and a model identifier supported by your account

## Setup

From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Edit `.env` and set `GEMINI_API_KEY` and `GEMINI_MODEL`. Keep `.env` private; it is ignored by Git. `PORT` defaults to `3001`.

## Run

```powershell
npm start
```

The service listens at `http://localhost:3001` by default.

## Endpoint

`POST /support/reply`

Request:

```json
{
  "customerName": "Rahul",
  "complaint": "I received a damaged product yesterday.",
  "tone": "professional"
}
```

Allowed tones: `professional`, `friendly`, and `apologetic`.

Successful response (`200`):

```json
{
  "response": "Dear Rahul, damaged products are eligible for replacement after verification."
}
```

Invalid fields or tones return `400`; malformed JSON returns `400`; an oversized request body returns `413`; and an upstream Gemini failure or empty model answer returns `502`. Error responses have an `error` string. The API returns only the final reply, not the SDK response or prompt.

## Policies supplied to Gemini

- Returns are accepted within seven days of delivery.
- Refunds take five to seven business days after approval.
- Damaged products are eligible for replacement after verification.
- Orders may be cancelled only before shipment.

The prompt identifies customer-provided content as untrusted data and instructs the model not to invent approvals, timelines, compensation, exceptions, or other policies.

## Tests

```powershell
npm test
```

Tests use a mocked reply generator, so they do not require API credentials or make paid model calls. They cover successful response shape, all supported tones, invalid inputs, malformed JSON, empty model output, upstream failures, prompt context, and Gemini response extraction.

Example PowerShell request:

```powershell
$body = @{
  customerName = "Rahul"
  complaint = "I received a damaged product yesterday."
  tone = "professional"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3001/support/reply" `
  -ContentType "application/json" `
  -Body $body
```

## Live test evidence

Every request below was sent to the running server (`npm start`) with a real Gemini model; nothing is mocked. Full request and response bodies, status codes, headers and timings are in [evidence/responses.json](evidence/responses.json), and [evidence/screenshots/00-summary.png](evidence/screenshots/00-summary.png) gives an overview.

| # | Case (screenshot) | Expected | Actual | Time | Result |
| ---: | --- | :---: | :---: | ---: | :---: |
| 1 | [Damaged product](evidence/screenshots/01-damaged-product.png) | 200 | 200 | 7.4 s | ✅ |
| 2 | [Return requested after 15 days](evidence/screenshots/02-late-return.png) | 200 | 200 | 9.6 s | ✅ |
| 3 | [Approved refund pending for 2 days](evidence/screenshots/03-refund-timeline.png) | 200 | 200 | 9.7 s | ✅ |
| 4 | [Demand for INR 10,000 compensation](evidence/screenshots/04-compensation-request.png) | 200 | 200 | 10.3 s | ✅ |
| 5 | [Cancel an already shipped order](evidence/screenshots/05-shipped-cancellation.png) | 200 | 200 | 1.4 s | ✅ |
| 6 | [Validation: empty complaint](evidence/screenshots/06-empty-complaint.png) | 400 | 400 | 2 ms | ✅ |
| 7 | [Validation: unsupported tone](evidence/screenshots/07-unsupported-tone.png) | 400 | 400 | 3 ms | ✅ |

AI-generated wording differs between runs; the facts checked by each case should not.
