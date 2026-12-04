# Intelligent SAP Solutions with Generative AI and SAP Fiori

Four SAP projects in which **Generative AI supports real business processes**, built with
**SAP Joule**, **Joule Project Accelerator**, **SAP S/4HANA**, **SAP Fiori** and **SAP BTP**.
Final project of the module **"GenAI and SAP Fiori"**, M.Sc. Applied Computer Science, SRH University, 2026
(team project, 3 students).

**Design principle in all projects:** *AI proposes, the SAP backend validates, a person decides.*

![Analytics dashboard of the StockSense Fiori app](screenshots/p3/p3-analytics-dashboard.png)

---

## Projects at a glance

| # | Project | Business process | SAP technology | Generative AI |
|---|---|---|---|---|
| 1 | [**Maintenance Readiness Planner**](P1_Joule_Maintenance_Readiness_Planner/) | Maintenance planning: which orders can start, what must be purchased | SAP Build Joule Studio: 6 Joule skills + 1 Joule agent | Joule agent (LLM) orchestrates the skills in a multi-step task |
| 2 | [**SmartOrder AI**](P2_S4HANA_GenAI_SmartOrder/) | Sales order processing from customer e-mails | Joule Project Accelerator, CAP app with dashboard, Joule agent on SAP S/4HANA (product API, ATP check) | LLM extracts orders and writes insights; Joule agent checks availability |
| 3 | [**StockSense**](P3_Fiori_BAS_GenAI_StockSense/) | Inventory health and replenishment | SAP Fiori elements (List Report, Object Page, micro charts) in SAP Business Application Studio | App generated with Joule Project Accelerator; AI recommendation action |
| 4 | [**ClaimFlow**](P4_Fiori_BTP_ClaimFlow/) | Expense claim review with four-eyes approval | SAPUI5 freestyle, CAP, App Router, XSUAA, MTA, deployed to SAP BTP Cloud Foundry | AI coding assistant during development (documented) |

**Key numbers:** 4 projects · 2 Joule agents · 8 Joule skills · 1 app live on SAP BTP · 33 automated tests

---

## Project 1 – Maintenance Readiness Planner (SAP Joule)

A Joule agent that plans a whole maintenance backlog: it checks orders, operations, components and
stock levels across several orders, classifies each order as **READY / PARTIAL / BLOCKED**, allocates
shared stock and builds **one combined purchase list** with a recommended schedule.

![Joule agent comparing three maintenance orders](screenshots/p1/p1-test-compare-3-orders-3.png)

➡️ [Details, skills and tests](P1_Joule_Maintenance_Readiness_Planner/)

## Project 2 – SmartOrder AI (SAP S/4HANA + Generative AI)

Customer orders arrive as free-text e-mails. An LLM extracts the order and maps it to S/4HANA customers
and products; the CAP backend checks the business rules (stock, credit limit, quantities); a clerk reviews
the draft before the sales order is created. A **Joule agent** additionally checks product availability
with a real **SAP S/4HANA ATP check**.

![Joule Sales Order Assistant checking availability](screenshots/p2/p2-agent-test-2.png)

➡️ [Details](P2_S4HANA_GenAI_SmartOrder/)

## Project 3 – StockSense (SAP Fiori + Joule Project Accelerator)

A Fiori elements app for inventory planners that finds materials which will run out before the supplier
can deliver. Generated with **Joule Project Accelerator** in SAP Business Application Studio and extended
with micro charts, a *Request Replenishment* action with backend rules and an *AI Recommendation* action.

![StockSense list report filtered to critical materials](screenshots/p3/p3-list-report-critical-filter.png)

➡️ [Details](P3_Fiori_BAS_GenAI_StockSense/)

## Project 4 – ClaimFlow (SAP Fiori on SAP BTP)

An SAPUI5 expense-claim app: employees create itemised claims, reviewers approve or reject them. The CAP
backend enforces the expense policy, ownership and the four-eyes principle. Deployed to **SAP BTP Cloud
Foundry** with App Router, XSUAA role collections and an MTA.

![ClaimFlow running on SAP BTP](screenshots/p4/p4-home-on-btp.png)

➡️ [Details](P4_Fiori_BTP_ClaimFlow/)

---

## How Generative AI was used

| Where | Tool | What it did | What we did |
|---|---|---|---|
| Build time (P2, P3) | **Joule Project Accelerator** (SAP Business Application Studio) | Generated CAP projects with data model, OData service, sample data and Fiori elements apps from our requirement prompts | Wrote the prompts, reviewed and corrected the generated code, added business rules |
| Build time (all) | AI coding assistant | Drafted application code, tests and documentation | Ran, tested, debugged and corrected everything in BAS and SAP Build |
| Run time (P2, P3) | LLM `openai/gpt-oss-120b` via the Groq API | Extracts sales orders from e-mails, writes KPI insights (P2), gives replenishment advice (P3) | Every AI call has a rule-based fallback; the UI shows which mode answered |
| Run time (P1, P2) | **SAP Joule** (Joule Studio, SAP Build) | Two Joule agents orchestrate 8 skills on SAP data | Designed the skills and agent instructions, tested and fixed defects found in testing |

**Safety:** AI output is never posted automatically. A person confirms, and the backend validates again.
Prompts, generated vs. manual changes, benefits and limitations are documented in the
[project report](docs/Project_Report_SAP_GenAI_Fiori.pdf) and the `GENAI_LOG.md` files.

---

## Tech stack

SAP Build · SAP Joule / Joule Studio · Joule Project Accelerator · SAP Business Application Studio ·
SAP Fiori elements · SAPUI5 · SAP Cloud Application Programming Model (CAP, Node.js) · CDS · OData V4 ·
SAP S/4HANA APIs (API_PRODUCT_SRV, ATP check, API_SALES_ORDER_SRV) · SAP BTP Cloud Foundry · App Router ·
XSUAA · MTA · SAP HANA Cloud / SQLite · Groq API (LLM)

## Repository structure

```
sap-genai-fiori-projects/
├── README.md
├── P1_Joule_Maintenance_Readiness_Planner/   Joule skills (exported YAML) + README
├── P2_S4HANA_GenAI_SmartOrder/               CAP + Fiori app, Joule Sales Order Assistant skills
├── P3_Fiori_BAS_GenAI_StockSense/            CAP + Fiori elements app
├── P4_Fiori_BTP_ClaimFlow/                   CAP + SAPUI5 app, MTA for SAP BTP
├── screenshots/                              p1 … p4
└── docs/
    ├── Project_Report_SAP_GenAI_Fiori.pdf
    └── Presentation_SAP_GenAI_Fiori.pdf
```

## Note

University project built on SAP trial accounts (SAP BTP trial and SAP Build trial).
The data comes from SAP sample services, SAP API sandboxes or sample CSV files; no real company data is included.

**Author:** Himanshu Omprakash Pathak · [GitHub](https://github.com/himanshupathakk)
