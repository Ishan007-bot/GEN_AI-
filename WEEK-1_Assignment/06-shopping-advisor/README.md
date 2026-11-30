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

## Automated and acceptance testing

```powershell
npm test
```

Automated tests cover catalogue calculations and mock-agent HTTP behavior without API credentials. After all six Week 1 applications are implemented, run the full test plan and verify the actual tool traces. Include:

1. MacBook Air price: internal lookup returns INR 90,000 without web search.
2. Laptops priced at or below INR 60,000: Lenovo, ASUS, and Dell, with stock disclosed.
3. Dell availability: out of stock.
4. Available 16GB laptop under INR 60,000: ASUS Vivobook, not Dell.
5. ASUS online comparison: internal lookup plus Tavily, with retrieved sources and configuration uncertainty.
6. Laptop and accessory requests under a combined INR 60,000 budget.
7. General question such as "What is an operating system?": direct answer with no tools.
8. Exact price boundary, unknown product, missing RAM, and no-match filters.
