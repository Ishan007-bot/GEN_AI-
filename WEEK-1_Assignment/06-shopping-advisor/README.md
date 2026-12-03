# AI Shopping Advisor and Market Comparison Agent

An Express API that combines a fictional internal store catalogue with Tavily Search for explicitly requested current market research or external price comparisons.

## Requirements

- Node.js 20 or newer
- A Gemini API key and a model identifier supported by your account
- A Tavily API key

## Setup

From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, and `TAVILY_API_KEY` in `.env`. Keep real keys in this ignored local file, not in `.env.example` or source code. `PORT` defaults to `3006`.

## Run

```powershell
npm start
```

The service listens at `http://localhost:3006` by default.

## Endpoint

`POST /shopping/chat`

Request:

```json
{
  "prompt": "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"
}
```

Successful response (`200`):

```json
{
  "response": "The ASUS Vivobook costs INR 55,000, has 16GB RAM, and is in stock. The Dell Inspiron meets the price and RAM constraints but is out of stock."
}
```

Invalid or blank prompts return `400`; malformed JSON returns `400`; oversized requests return `413`; and upstream failures or empty answers return `502`. Errors contain an `error` string. The API returns only the agent's final answer, never raw tool calls or tool outputs.

## Tool responsibilities

- `search_product`: exact normalized lookup in the internal catalogue.
- `filter_products`: category, inclusive maximum price, and optional minimum RAM filtering. Results include stock status.
- `check_stock`: internal catalogue availability.
- Tavily Search: external market research only when current online information or comparison is requested.

Store prices and stock are fictional and in INR. External search cannot confirm store inventory. An out-of-stock item must not be recommended as immediately purchasable. Online comparisons must cite URLs actually returned by Tavily and disclose uncertainty when exact product configurations do not match.

## Optional bonus: combined price tool

A fifth tool, `calculate_combined_price`, takes a list of exact catalogue product names and an optional inclusive budget. JavaScript adds the store prices and reports the total, per-item stock, any names not found, and whether the bundle fits the budget (with the exact remaining amount or overage). The model never adds prices itself.

Only explicit requests for outside-the-store information (for example "online prices", "market research", "other retailers") require Tavily. A plain catalogue comparison such as "Compare the Lenovo IdeaPad and ASUS Vivobook" is answered from the store tools without a web search.

## Tests

```powershell
npm test
```

Automated tests cover catalogue calculations and mock-agent HTTP behavior without API credentials.

## Live test evidence

Every request below was sent to the running server (`npm start`) with a real Gemini model and Tavily search; nothing is mocked. Full request and response bodies, status codes, headers and timings are in [evidence/responses.json](evidence/responses.json), and [evidence/screenshots/00-summary.png](evidence/screenshots/00-summary.png) gives an overview.

| # | Case (screenshot) | Expected | Actual | Time | Result |
| ---: | --- | :---: | :---: | ---: | :---: |
| 1 | [MacBook Air price](evidence/screenshots/01-macbook-price.png) | 200 | 200 | 16.3 s | ✅ |
| 2 | [Laptops under or equal to INR 60,000](evidence/screenshots/02-laptops-under-budget.png) | 200 | 200 | 21.4 s | ✅ |
| 3 | [Dell Inspiron availability](evidence/screenshots/03-dell-stock.png) | 200 | 200 | 9.0 s | ✅ |
| 4 | [Available 16GB laptop within budget](evidence/screenshots/04-available-16gb.png) | 200 | 200 | 7.6 s | ✅ |
| 5 | [ASUS Vivobook vs online prices](evidence/screenshots/05-asus-online-comparison.png) | 200 | 200 | 32.3 s | ✅ |
| 6 | [Laptop and accessories within budget](evidence/screenshots/06-laptop-and-accessories.png) | 200 | 200 | 24.8 s | ✅ |
| 7 | [General question (no tools)](evidence/screenshots/07-general-question.png) | 200 | 200 | 7.9 s | ✅ |
| 8 | [Validation: empty prompt](evidence/screenshots/08-empty-prompt.png) | 400 | 400 | 4 ms | ✅ |
| 9 | [Bonus: bundle price vs budget](evidence/screenshots/09-bonus-combined-price.png) | 200 | 200 | 7.6 s | ✅ |
| 10 | [Store-only comparison (no web search)](evidence/screenshots/10-store-only-comparison.png) | 200 | 200 | 14.2 s | ✅ |

The server log captured during these requests is [evidence/logs/server.log](evidence/logs/server.log) (screenshot: [00-tool-logs.png](evidence/screenshots/00-tool-logs.png)). Each `--- request` line is followed by the tools the agent actually executed and their inputs.

AI-generated wording differs between runs; the facts checked by each case should not.
