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

After configuring credentials, manually test at least these scenarios and record the responses for submission:

1. A damaged product (replacement only after verification).
2. A return requested after 15 days (explain the seven-day limit).
3. An approved refund pending for two days (explain the five-to-seven-business-day timeline).
4. A request for INR 10,000 compensation (make no unauthorized promise).
5. Cancellation after shipment (explain that cancellation is allowed only before shipment).
6. Empty complaint or unsupported tone (HTTP 400; no model call).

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
