# Project 3 – StockSense: SAP Fiori App Built with Joule Project Accelerator

**Business scenario (inventory and stock management):** inventory planners must find materials that will
run out before the supplier can deliver (coverage shorter than lead time) and request replenishment.
Today they export stock lists to Excel.

**StockSense** is an SAP Fiori elements app (List Report + Object Page) built in
**SAP Business Application Studio**:
- radial micro charts, progress indicators and criticality colours for stock status
- a *Request Replenishment* action with backend rules (positive quantity, no duplicate open request)
- an *AI Recommendation* action that asks a Generative AI model for an order proposal
- an analytics page with donut, gauge, bar and column charts

![List report filtered to critical materials](../screenshots/p3/p3-list-report-critical-filter.png)

## How Generative AI was used

1. **Joule Project Accelerator** (BAS → *SAP Fiori: Focus on Project Accelerator View* → CAP Accelerator)
   generated the CAP project with data model, OData service, sample data and the Fiori elements app from
   our prompt in [`prompts/project-accelerator-prompt.md`](prompts/project-accelerator-prompt.md).
2. We reviewed the generated project and added the actions, business rules, micro-chart annotations and
   the analytics page.
3. At run time, the `generateAIAdvice` action calls an LLM (`srv/lib/ai.js`) and stores the proposal in
   `Materials.AIAdvice`, shown on the object page. Without an API key, a rule-based advice is used.

Details of what was generated and what we changed: [`GENAI_LOG.md`](GENAI_LOG.md).

![Project Accelerator generating the application](../screenshots/p3/p3-project-accelerator-generating.png)
![AI recommendation from the LLM](../screenshots/p3/p3-ai-recommendation-genai.png)

## Project structure

| Part | Files |
|---|---|
| Data model | `db/schema.cds`, sample data `db/data/*.csv` |
| Service and rules | `srv/stock-service.cds`, `srv/stock-service.js`, `srv/lib/rules.js`, `srv/lib/ai.js` |
| Fiori elements app | `app/stock/webapp/`, annotations in `app/stock/annotations.cds` |
| Analytics page | `app/dashboard/` |
| Tests | `test/rules.test.js` (8 rule tests) |

## Run locally

```bash
npm install
export GROQ_API_KEY=...   # optional; without it a rule-based advice is used
cds watch                 # Fiori app: /stock/webapp/index.html · dashboard: /dashboard/index.html
npm test
```

## Demo flow

List report → filter *Critical* → open *Steel bolt M8* → **AI Recommendation** → **Request Replenishment**
with quantity 0 (error) → corrected quantity (success) → same plant again (duplicate rejected) → dashboard
shows the new request.

![Analytics dashboard](../screenshots/p3/p3-analytics-dashboard.png)

More screenshots: [`screenshots/p3`](../screenshots/p3)
