# AI-Powered Structured Data Extraction Pipeline

An enterprise-grade, type-safe document extraction system built with **TypeScript** and the **Anthropic Claude 3.5 Sonnet API**. This pipeline processes raw unstructured text from vendor invoices, contracts, and purchase orders, converts it into strict JSON structures, validates the math/logic, and automatically handles errors using an intelligent retry loop.

---

## What We Built: System Architecture

When processing documents, traditional AI systems often hallucinate missing data or output bad math. This system prevents that by wrapping Claude in a programmatic validation and retry loop:

[Raw Text Document] 
         │
         ▼
┌───────────────────┐
│ Claude API Call   │◄──────────────┐
│ (Forced Tool Use) │               │
└─────────┬─────────┘               │ (If Validation Fails)
│                         │
▼                         │ Feed Back Exact
[Extracted JSON]                  │ Error Message
│                         │
▼                         │
┌───────────────────┐               │
│ Semantic Rules    ├───────────────┘
│ Validation Engine │
└─────────┬─────────┘
│
├─ (Passes Rules & High Confidence) ──► [AUTOMATED SUCCESS DB]
│
└─ (Fails Retries OR Low Confidence) ─► [MANUAL HUMAN REVIEW]

---

## Core Capabilities Developed

### 1. Zero Hallucinations (Nullable Fields)
We configured the JSON schema to explicitly accept `null` for missing fields. If an invoice lacks payment terms or a contract lacks an expiration date, Claude returns `null` instead of inventing a placeholder value.

### 2. Multi-Point Semantic Validation
Before data is saved to a database, a native TypeScript engine validates business-critical logic:
* **Accounting Check:** Line Items Sum $\rightarrow$ Subtotal.
* **Tax Check:** Subtotal + Tax $\rightarrow$ Total (with mathematical floating-point safety).
* **Chronology Check:** Contract Effective Date must be before the Expiration Date.
* **Evidence Check:** Important values must be backed up by an exact string snippet extracted from the text.

### 3. Native Tool-Result Error Loop
If validation rules fail, the code automatically formats a type-safe `tool_result` message containing the exact error array and injects it back into Claude's context window. Claude reviews its error, checks the source text, and either corrects its mistake or safely lowers its internal confidence metrics.

### 4. Human-In-The-Loop Routing
If Claude's confidence score falls below **85%** or if the validation loop fails to reach structural consistency after **2 retries**, the document is safely isolated and flagged as `HUMAN_REVIEW_FAILED_VALIDATION`.

---

## Use Cases

This pipeline can be adapted to extract structured data from any unstructured document domain. Below are all applicable categories:

---

### Finance & Accounting
| Document | Extracted Data |
|---|---|
| **Vendor Invoices** | Invoice number, line items, subtotal, tax, total, payment terms, due date |
| **Purchase Orders** | PO number, vendor, items, quantities, unit prices, delivery terms |
| **Bank Statements** | Account number, transactions, opening/closing balance, date range |
| **Expense Reports** | Expense categories, amounts, dates, approval status |
| **Financial Statements** | Revenue, COGS, net income, assets, liabilities, equity |
| **Receipts** | Merchant, items, tax, total, payment method, timestamp |
| **Credit Notes / Refunds** | Original invoice ref, credited amount, reason, issuer |

---

### Legal & Compliance
| Document | Extracted Data |
|---|---|
| **Contracts & Agreements** | Parties, effective date, expiration date, obligations, penalty clauses |
| **Non-Disclosure Agreements** | Disclosing party, receiving party, scope, duration, jurisdiction |
| **Service Level Agreements** | SLA metrics, uptime guarantees, breach consequences, review cycles |
| **Terms & Conditions** | Key clauses, liability caps, governing law, amendment procedures |
| **Regulatory Filings** | Filing entity, dates, regulatory body, compliance flags |
| **Intellectual Property Licenses** | Licensor, licensee, IP scope, royalty terms, territory |

---

### Human Resources & Recruitment
| Document | Extracted Data |
|---|---|
| **Resumes / CVs** | Name, contact, skills, work history, education, certifications |
| **Job Descriptions** | Role title, required skills, responsibilities, seniority, salary band |
| **Employment Contracts** | Start date, compensation, benefits, notice period, non-compete clauses |
| **Performance Reviews** | Employee, rating, goals achieved, areas for improvement, reviewer |
| **Onboarding Forms** | Personal details, emergency contacts, tax info, bank details |

---

### Healthcare & Medical
| Document | Extracted Data |
|---|---|
| **Medical Records / Notes** | Patient ID, diagnosis codes (ICD), medications, procedures, dates |
| **Insurance Claims** | Claim number, patient, provider, procedure codes, billed/approved amounts |
| **Lab Reports** | Test names, values, reference ranges, abnormal flags, ordering physician |
| **Prescriptions** | Drug name, dosage, frequency, prescriber, patient, refill count |
| **Discharge Summaries** | Admission/discharge dates, diagnosis, treatment summary, follow-up plan |

---

### Real Estate & Property
| Document | Extracted Data |
|---|---|
| **Lease Agreements** | Tenant, landlord, property address, rent, lease term, deposit |
| **Property Deeds** | Grantor, grantee, legal description, consideration, recording date |
| **Appraisal Reports** | Property address, appraised value, comparables, condition rating |
| **Mortgage Documents** | Lender, borrower, principal, interest rate, amortization schedule |

---

### Logistics & Supply Chain
| Document | Extracted Data |
|---|---|
| **Bills of Lading** | Shipper, consignee, cargo description, weight, port of origin/destination |
| **Customs Declarations** | HS codes, country of origin, declared value, duty amounts |
| **Delivery Notes** | Order ref, items delivered, quantities, condition, delivery date |
| **Freight Invoices** | Carrier, origin, destination, weight, freight charges, fuel surcharge |

---

### Insurance
| Document | Extracted Data |
|---|---|
| **Policy Documents** | Policy number, coverage type, premium, limits, exclusions, renewal date |
| **Claims Forms** | Claimant, incident date, description, estimated loss, supporting docs |
| **Underwriting Reports** | Risk score, coverage decision, conditions, premium calculation basis |

---

### Government & Public Sector
| Document | Extracted Data |
|---|---|
| **Tax Returns** | Taxpayer ID, income, deductions, tax owed/refund, filing year |
| **Permit Applications** | Applicant, permit type, location, scope of work, approval status |
| **Court Filings** | Case number, parties, charges/claims, filing date, judge |
| **Grant Applications** | Applicant org, requested amount, project description, milestones |

---

### Academic & Research
| Document | Extracted Data |
|---|---|
| **Academic Transcripts** | Student name, institution, courses, grades, GPA, graduation date |
| **Research Papers** | Title, authors, abstract, methodology, findings, citations |
| **Grant Proposals** | PI name, funding body, budget breakdown, research objectives |

---

### Sales & Marketing
| Document | Extracted Data |
|---|---|
| **RFPs / RFQs** | Issuing org, requirements, submission deadline, evaluation criteria |
| **Proposals / Quotes** | Vendor, pricing breakdown, validity period, scope of work |
| **Customer Feedback / Reviews** | Sentiment, mentioned products, pain points, ratings, feature requests |
| **Product Catalogs** | SKUs, descriptions, prices, specifications, availability |

---

### IT & Technical Operations
| Document | Extracted Data |
|---|---|
| **Software License Agreements** | License type, seat count, expiry, permitted use, transfer restrictions |
| **Security Audit Reports** | Vulnerabilities found, severity levels, affected systems, remediation steps |
| **Change Request Forms** | Change ID, requester, scope, risk level, rollback plan, approval |
| **System Requirement Specs** | Functional requirements, non-functional requirements, constraints |

---

## File Structure

```text
doc-extraction-pipeline/
├── .env                  # Secure API Key Storage
├── tsconfig.json         # TypeScript Compiler Configuration
├── package.json          # Node.js Dependencies & Run Scripts
├── pipeline.ts           # Types, Tool Schemas, Validator & LLM Run-Loop
└── index.ts              # Entry point to execute mock documents


Setup & Installation
1. Clone/Initialize Project
Ensure you have Node.js installed, then run:

Bash
mkdir doc-extraction-pipeline
cd doc-extraction-pipeline
npm init -y
2. Install Dependencies
Bash
npm install @anthropic-ai/sdk dotenv
npm install -D typescript @types/node ts-node
3. Create Environment File
Create a .env file in the root directory:

Code snippet
ANTHROPIC_API_KEY=your_actual_claude_api_key_here
How to Execute the Project
Because Node.js requires modern ECMAScript module compilation, compile and execute the project with the following commands:

Bash
# 1. Compile TypeScript (.ts) into Production JavaScript (.js)
npx tsc

# 2. Run the pipeline execution engine
node index.js
Testing Scenarios
To see the Error-Feedback Loop & Human Escalation: In index.ts, set the mock invoice total to an invalid number like $850.00. The console will log validation errors as Claude dynamically tries to resolve it over 3 attempts before safely escalating it to humans.

To see Automated Processing Success: In index.ts, correct the mock invoice total to $880.00. The pipeline will execute flawlessly on Attempt 1 and pass with an AUTOMATED_PROCESSING_SUCCESS status.