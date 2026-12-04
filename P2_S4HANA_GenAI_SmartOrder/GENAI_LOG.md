# Generative AI usage log – Project 2 (SmartOrder AI)

> Mandatory documentation of how Generative AI was used. Update the "Result" column with what *your* run produced
> and reference your screenshot IDs. Keep this file and the report consistent.

## A. GenAI used to BUILD the solution (development time)
| # | Stage | Tool | Prompt / instruction (summary) | What the AI generated | What we changed / validated |
|---|---|---|---|---|---|
| 1 | Project setup | SAP Joule Project Accelerator (BAS) | `prompts/project-accelerator-prompt.md` | CAP project structure, `db/schema.cds`, service, Fiori elements list report + object page, CSV sample data | Renamed namespace to `smartorder`, added `IntakeLogs`, set `@readonly` on projections, checked keys/associations (P2-S3) |
| 2 | Test data | BAS AI chat extension (LEAN AI / Freebird AI), `/cap-edit-data` | `/cap-edit-data #db/data/smartorder-SalesOrders.csv Create 60 meaningful sales orders between July and November 2026, 8-digit numbers starting 10000001, statuses Open, In Process, Delivered, Invoiced; older orders are Invoiced.` | Sales order + item CSV rows | Checked that item amounts = qty × price and header NetAmount = sum of items; fixed wrong totals (P2-S4) |
| 3 | AI service code | BAS AI chat / external LLM | "Write a Node.js function that calls an OpenAI-compatible chat API and returns JSON with customerID, requestedDate, items[{product, quantity}], confidence. Use only the given master data." | First version of `srv/lib/ai.js` | Added fallback parser, error handling, `temperature: 0`, JSON mode, prompt restricted to master data |
| 4 | Business rules | BAS AI chat | "Generate validation rules for a sales order draft: positive integer quantity, max 500, stock check as warning, credit limit including open orders." | Draft of `srv/lib/rules.js` | Wrote unit tests `test/rules.test.js` (7 tests), fixed rounding |
| 5 | Dashboard UI | BAS AI chat | "Create a Fiori-styled HTML dashboard with KPI tiles, donut, bar and line charts from the OData service." | Layout skeleton | Replaced CDN chart library with own SVG charts (`minicharts.js`) to work offline; added draft editor and log table |

## B. GenAI used INSIDE the business process (run time)
| Step | Input | GenAI task | Output used by SAP |
|---|---|---|---|
| Order intake | Customer e-mail text | Extract customer, products, quantities, delivery date + confidence (`EXTRACTION_PROMPT` in `srv/lib/ai.js`) | Draft → validated by CAP → `SalesOrders` + `SalesOrderItems` (S/4HANA sales order model) |
| Sales insights | KPI JSON computed from sales orders | Write 4 management bullets + 1 action | Shown in dashboard |

## C. Benefits observed (fill with your numbers)
* Order capture: ~6 min manual typing → ~30 s review (measure with a stopwatch for 3 sample e-mails).
* Development: project skeleton + annotations + sample data generated in minutes instead of hours.

## D. Limitations
* LLM can mis-map similar product names → human review + server re-validation.
* Sandbox S/4HANA is read-only → writes go to the CAP mirror of the sales order model.
* No API key / internet → transparent fallback parser (mode badge shows it).
