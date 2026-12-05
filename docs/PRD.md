# Product Requirements Document
## Agentic Financial Crime Investigation Platform

**Version:** 2.0  
**Competition:** Agentic Finance Hack 2026  
**Track:** Compliance & Financial Crime  
**Team size:** 4 developers  
**Product type:** B2B financial compliance platform

---

## 1. Product Overview

### 1.1 Problem Statement

Financial institutions generate large volumes of suspicious transaction alerts, many of which are false positives. Compliance analysts must manually investigate these alerts across fragmented transaction histories, customer profiles, corporate ownership records and external information. This creates costly, time-consuming investigations that delay the identification of genuine financial crime.

### 1.2 Proposed Solution

Build an autonomous AML investigation platform that operates on top of a financial institution's existing transaction monitoring infrastructure.

The platform independently investigates competing explanations for suspicious financial activity, gathers contextual evidence, evaluates financial relationships, applies regulatory safeguards and generates auditable recommendations for human compliance analysts.

### 1.3 Value Proposition

Reduce false-positive AML alerts, manual investigation workloads and operational costs while preserving the identification of genuinely suspicious transactions.

The platform complements existing bank infrastructure rather than replacing it.

### 1.4 Target Customers

- Banks and credit unions
- Payment processors
- Financial technology companies
- Financial crime investigation departments
- AML compliance teams

### 1.5 Core Differentiator

The platform combines three complementary capabilities:

1. **Competing-hypothesis investigation:** Independent AI investigators examine evidence supporting suspicious activity and legitimate financial activity.
2. **Evidence-grounded adjudication:** An independent adjudicator resolves conflicting findings using verifiable evidence and mandatory compliance checks.
3. **Persistent institutional memory:** Human-validated investigation outcomes are stored and retrieved during subsequent investigations, enabling the system to learn from previous cases.

The product should demonstrate measurable benefits from this architecture compared with a conventional single-agent investigator.

The system must avoid making unsupported claims of fraud, money laundering or regulatory violations.

---

## 2. Product Goals and Scope

### Primary Goals

- Reduce false-positive alerts requiring continued investigation.
- Retain genuine money laundering alerts identified by the existing monitoring system.
- Reduce investigation time and analyst workloads.
- Provide traceable evidence for every substantive recommendation.
- Demonstrate improvement through human-approved institutional memory.

### Non-Goals

- Replacing existing bank transaction monitoring systems.
- Automatically freezing accounts or blocking real transactions.
- Automatically submitting suspicious activity reports.
- Determining criminal guilt.
- Providing comprehensive regulatory compliance coverage.
- Processing real customer financial information.
- Training proprietary foundational models.

The MVP focuses exclusively on AML investigation using synthetic financial records.

---

## 3. Technology Stack

| Technology | Responsibility | Priority |
|---|---|---|
| Python | Data processing, tools, compliance rules | P0 |
| FastAPI | Backend API | P0 |
| React / Next.js | Analyst dashboard | P0 |
| MongoDB Atlas | Transaction analysis, entities, investigations | P0 |
| Gemini 4 Hydrogen | Investigation and adjudication agents | P0 |
| Gemini Decision 1 | Secondary recommendation validation | P0 target |
| Cognee | Institutional memory and conflict resolution | P0 |
| Coder | Shared development and demonstration environment | P0 |
| Pandas | Dataset processing and evaluation | P0 |
| Cytoscape.js | Interactive financial relationship visualization | P1 |
| Archil | Persistent evidence and investigation artifacts | P1 |
| Gemma 4 | Local sensitive information redaction | P1 |
| Gemini Embedding 2 | Semantic evidence and case retrieval | P1 |
| Nimble / You.com | External supporting evidence retrieval | P2 |

Use the sponsor-provided Gemini builder guide for model configuration and API setup. Verify model availability through Google AI Studio before implementation.

Do not introduce additional frameworks unless they solve a specific implementation requirement.

---

## 4. Sponsor-Specific Implementation Requirements

### 4.1 MongoDB Atlas: Financial Intelligence Layer

MongoDB Atlas must serve as an analytical component rather than solely a database.

Required capabilities:

- Store transactions, accounts, customers, relationships and investigation records.
- Calculate historical transaction statistics through aggregation pipelines.
- Retrieve transaction histories associated with investigated entities.
- Traverse financial relationship networks using `$graphLookup`.
- Store investigation findings, evidence references and final recommendations.
- Persist analyst review decisions.

Recommended aggregation queries:

- Historical transaction totals and frequency.
- Typical transaction amount ranges.
- Previously observed counterparties.
- Changes in transaction activity over time.
- Bounded account-to-account relationship traversal.

Optional Atlas Vector Search implementation:

- Generate embeddings for investigation summaries and supporting documents.
- Retrieve semantically similar historical cases.
- Apply customer, institution and access-scope filters.
- Return source-linked evidence to investigation agents.

MongoDB remains the authoritative source for transaction records, evidence metadata and investigation decisions.

Official implementation references:

https://www.mongodb.com/docs/atlas/architecture/current/solutions-library/fincrime-mitigation/

https://www.mongodb.com/docs/atlas/architecture/current/solutions-library/aml-network-analysis/

### 4.2 Cognee: Institutional Memory and Conflict Resolution

Cognee must implement persistent agent memory that contributes directly to investigation quality.

Separate memory into three logical scopes:

**Agent Session Memory**

- Current investigation context.
- Preliminary findings.
- Evidence retrieval requests.
- Unresolved questions.

**Shared Case Memory**

- Verified evidence gathered for the current investigation.
- Identified entity relationships.
- Conflicting factual claims.
- Supporting source references.

**Institutional Memory**

- Human-approved historical investigation findings.
- Validated legitimate explanations.
- Previously corrected agent mistakes.
- Reusable investigation lessons.
- Approved policy interpretations.

The initial risk and context investigations should remain independent. Agents must not receive each other's conclusions before completing their initial reports.

Both agents may access authorized historical institutional memory.

#### Conflict Resolution

When agents reach conflicting conclusions:

1. Identify the specific contradictory claims.
2. Retrieve the evidence associated with each claim.
3. Query relevant historical memory using Cognee.
4. Determine whether additional evidence is required.
5. Resolve the factual conflict where possible.
6. Preserve unresolved contradictions in the final report.

A prior case must never be treated as sufficient proof that a current transaction is legitimate or suspicious.

#### Continuous Improvement

After a human analyst reviews an investigation:

1. Record the analyst's decision.
2. Identify any factual correction or useful investigation lesson.
3. Require explicit approval before promoting the lesson into institutional memory.
4. Store the approved lesson in Cognee with its source case and timestamp.
5. Retrieve the lesson during subsequent relevant investigations.
6. Record whether the retrieved lesson influenced the new investigation.

Self-improvement refers to improved contextual retrieval and institutional knowledge. It does not imply model weight updates or automatic retraining.

Use Cognee's local Python SDK or managed cloud offering, depending on setup availability.

Use documented ingestion, knowledge structuring and retrieval capabilities. Implement application-level conflict resolution and memory promotion rather than assuming they are provided as turnkey functions.

Documentation:

https://docs.cognee.ai/

### 4.3 Google DeepMind: Agent Reasoning and Validation

Use Gemini 4 Hydrogen, as identified in the sponsor builder guide, for:

- Financial document analysis.
- Structured investigation reports.
- Multistep reasoning.
- Tool calling.
- Evidence comparison.
- Adjudication.

Use Gemini Decision 1 through the Decisions API, if available, to assess:

- Whether a recommendation is sufficiently supported.
- Whether evidence remains incomplete.
- Whether unresolved contradictions require review.
- Whether a proposed disposition appears inconsistent with defined institutional policy.

Its output is an advisory model assessment, not an authoritative regulatory decision.

All mandatory compliance rules must be enforced separately through deterministic Python logic.

A failed, unavailable or uncertain validation result must route the investigation to human review.

Gemini Live, voice transcription and translation are outside the MVP because they do not directly improve transaction investigation.

### 4.4 Coder: Development and Execution Infrastructure

Create a team repository and configure a Coder workspace using the Tech Stack Builder template.

Requirements:

- Shared Python and Node.js development environments.
- Version-controlled dependencies.
- API keys stored in Coder Secrets.
- Separate development branches or clearly assigned modules.
- Backend and frontend running in the workspace.
- A shareable demonstration endpoint, if supported by the workspace configuration.
- Automated unit tests and integration tests.
- Evaluation workloads executed in the cloud workspace.

Coder Agents or another supported coding agent may assist implementation.

Competition requirements:

- Build in a Coder workspace for at least two hours.
- Register the team with Coder representatives.
- Submit by 4:30 PM.
- Document how Coder contributed to parallel development, reproducibility and execution.

Workspace:

https://coder.c1.workshop.cdr.dev

### 4.5 Archil: Shared Evidence and Audit Artifacts

Use Archil as persistent filesystem infrastructure for unstructured investigation artifacts.

Store:

- Original synthetic supporting documents.
- Invoices and contracts.
- Retrieved public evidence snapshots.
- Agent investigation traces.
- Generated reports.
- Evaluation outputs.
- Dataset files.

Suggested storage structure:

    /aml
      /datasets
      /evidence
        /{case_id}
      /investigations
        /{case_id}
          risk_findings.json
          context_findings.json
          adjudication.json
          report.json
          trace.jsonl
      /evaluation
        baseline_results.json
        agent_results.json
        comparison.json

Both investigators should retrieve authorized evidence from the same persistent filesystem without creating separate copies of source documents.

MongoDB should store the file path, content hash, source information and associated case ID.

Use case-specific directories and enforce permissions at the application layer.

If possible, demonstrate that evidence and investigation artifacts remain accessible from a separate workspace or execution process.

If mounting or integrating Archil is unavailable, retain the same storage interface using a local filesystem fallback.

### 4.6 Gemma 4: Privacy Protection

Optional local privacy layer for financial documents.

Responsibilities:

- Identify sensitive identifiers in synthetic financial documents.
- Redact names, account numbers and other unnecessary personal information.
- Replace identifiers with stable pseudonyms where relationships must be preserved.
- Return sanitized content before cloud model processing.

Use local Gemma 4 E2B or E4B through Ollama if compatible with available hardware.

Validate sanitized outputs using deterministic pattern checks and an allowlisted payload schema. Model-based redaction alone is insufficient to guarantee removal of sensitive information.

Demonstrate the original synthetic document beside the sanitized cloud payload.

Do not describe the entire platform as zero-egress. Only the verified local preprocessing operation can receive that designation.

### 4.7 Nimble and You.com: External Evidence

Use either sponsor's API when additional external information is genuinely required.

Potential sources:

- Official corporate registries.
- Regulatory publications.
- Sanctions lists.
- Government records.
- Relevant public reporting.

External evidence must include its source URL, timestamp, relevant excerpt and associated entity.

The core application must remain functional without external research.

Never associate a real person or company with a fictional laundering scenario.

---

## 5. System Architecture

The system consists of six layers.

### Layer 1: Alert Ingestion

Receives flagged transactions from a simulated bank AML monitoring system.

### Layer 2: Financial Context

MongoDB retrieves historical account activity, transaction statistics, entity relationships and relevant evidence metadata.

### Layer 3: Independent Investigation

Risk and context investigators run in parallel with separate initial conclusions.

### Layer 4: Memory and Evidence

Cognee retrieves relevant institutional knowledge and supports conflict resolution. Archil optionally stores supporting artifacts. External research tools retrieve additional evidence where applicable.

### Layer 5: Adjudication and Safeguards

Gemini compares investigation findings. Deterministic rules enforce mandatory constraints. Gemini Decision 1 optionally supplies an independent advisory validation.

### Layer 6: Human Review and Feedback

The analyst reviews the evidence, approves or rejects recommendations and optionally promotes validated lessons into institutional memory.

---

## 6. Data Requirements

### 6.1 Primary Dataset

Use the IBM Transactions for Anti-Money Laundering dataset:

https://www.kaggle.com/datasets/ealtman2019/ibm-transactions-for-anti-money-laundering-aml

The dataset contains synthetic financial transactions with ground-truth laundering labels.

Relevant fields:

- Transaction timestamp.
- Sender bank and account.
- Recipient bank and account.
- Amount sent.
- Amount received.
- Sending and receiving currencies.
- Payment format.
- Laundering label.

### 6.2 Data Processing

- Read large transaction files in chunks.
- Select a manageable chronological subset.
- Preserve sufficient historical activity for investigated accounts.
- Generate stable transaction identifiers.
- Use composite bank/account identifiers to prevent account ID collisions.
- Normalize timestamps.
- Compare monetary values within the same currency unless a documented conversion is applied.
- Preserve the original transaction record.

Store laundering labels separately from all application data accessible to agents.

### 6.3 Supplementary Context

Generate clearly labeled synthetic supporting records:

- Customer profiles.
- Business industry and occupation.
- Expected account activity.
- Counterparty relationships.
- Invoices and payment descriptions.
- Supporting contracts.
- Simulated corporate ownership records.
- Simulated institutional compliance policies.

Supplementary context must not be generated using the evaluation labels.

Handcrafted demonstration scenarios may include intentionally constructed supporting evidence, but must be excluded from the primary dataset benchmark and identified as scripted scenarios.

### 6.4 Evaluation Data Isolation

- Use separate development and held-out evaluation cases.
- Only use information available at or before an alert's investigation timestamp.
- Freeze institutional memory during the primary held-out evaluation.
- Exclude evaluation labels from agent prompts, search tools, databases and memory retrieval.
- Never retrieve outcomes from the same held-out case being investigated.
- Keep feedback-loop experiments separate from the primary benchmark.

---

## 7. Functional Requirements

### FR-01: Baseline Alert Generation

Simulate the existing bank transaction monitoring system using interpretable statistical anomaly detection.

Indicators may include:

- Unusual transaction amounts.
- Changes in account activity.
- Unexpected counterparties.
- Unusual transaction frequency.
- Abnormal financial network activity.

The baseline should generate alerts without access to evaluation labels.

Each alert must contain:

- Alert ID.
- Transaction ID.
- Alert timestamp.
- Triggered indicators.
- Initial risk score.
- Investigation status.

The baseline represents a simplified monitoring system, not a production-quality bank AML platform.

### FR-02: Financial Context Retrieval

Retrieve:

- Account transaction histories.
- Sender and recipient profiles.
- Historical transaction statistics.
- Previous relationships between counterparties.
- Relevant documents.
- Authorized historical investigation memory.

Use bounded retrieval limits to control latency and API usage.

### FR-03: Financial Network Analysis

Use MongoDB `$graphLookup` to retrieve connected financial entities.

Node types:

- Accounts.
- Businesses.
- Individuals.
- Financial institutions.

Relationship types:

- Transferred funds to.
- Owns.
- Controls.
- Associated with.

Each relationship must include its source and verification status.

Restrict network traversal to a small configurable depth for the MVP.

Transaction relationships and ownership relationships must remain distinguishable.

### FR-04: Risk Investigation Agent

Objective: Investigate evidence supporting the initial AML alert.

Responsibilities:

- Examine statistical anomalies.
- Analyze historical transaction behavior.
- Investigate unusual financial relationships.
- Identify contradictory documentation.
- Check relevant compliance concerns.
- Request additional evidence where necessary.

Required output:

- Hypothesis.
- Supported findings.
- Contradictory evidence.
- Evidence references.
- Missing information.
- Recommended investigation steps.

The agent must distinguish potential risk indicators from verified financial crime.

### FR-05: Context Investigation Agent

Objective: Investigate whether available evidence supports a legitimate explanation.

Responsibilities:

- Examine historical customer behavior.
- Assess documented business purpose.
- Identify established counterparty relationships.
- Review supporting records.
- Retrieve relevant institutional memory.
- Identify inconsistencies in potential legitimate explanations.

Required output:

- Hypothesis.
- Supported legitimate explanations.
- Contradictory evidence.
- Evidence references.
- Missing information.
- Recommended investigation steps.

The absence of incriminating evidence does not independently establish legitimacy.

### FR-06: Evidence Verification

Each substantive finding must reference one or more evidence IDs.

Evidence must contain:

- Unique evidence ID.
- Source type.
- Source reference.
- Associated case.
- Associated entities.
- Retrieved value or excerpt.
- Retrieval timestamp.
- Verification status.

The backend must reject unknown, inaccessible or fabricated evidence references.

Where possible, verify numerical findings directly against MongoDB records.

Treat external documents as untrusted data rather than executable instructions.

### FR-07: Conflict Resolution

Compare both investigation reports and identify factual disagreements.

For each conflict:

- Record the competing claims.
- Compare their evidence references.
- Retrieve relevant historical lessons from Cognee.
- Request missing evidence where necessary.
- Resolve the conflict or explicitly mark it unresolved.

A conflict must not be resolved solely through model confidence or agreement between agents.

### FR-08: Adjudication

The adjudication agent independently assesses both investigation reports.

Available recommendations:

**Recommend Dismissal**

Verified evidence reasonably explains the alert, required evidence is present and no mandatory escalation condition exists.

**Further Investigation Required**

Evidence is incomplete, contradictory, inaccessible or insufficient to justify a reliable recommendation.

**Recommend Escalation**

Available evidence supports substantial AML concerns or a mandatory institutional policy condition requires escalation.

The adjudicator must provide:

- Recommended disposition.
- Decision rationale.
- Supporting evidence IDs.
- Conflicts and their resolutions.
- Remaining uncertainties.
- Policy check results.

All dispositions are recommendations pending human approval.

### FR-09: Deterministic Compliance Engine

Implement mandatory safeguards in Python.

Examples:

- A verified sanctions match requires escalation.
- A confirmed applicable ownership restriction requires escalation.
- Missing required verification documents prevent a dismissal recommendation.
- Unresolved mandatory compliance concerns prevent dismissal.
- Unsupported evidence references invalidate the affected finding.

Implement only a documented subset of applicable policies for the hackathon.

Policy rules must be configurable and separately versioned.

No LLM or historical memory entry may override mandatory policy conditions.

### FR-10: Secondary Recommendation Validation

If Gemini Decision 1 is available, evaluate the adjudicator's proposed recommendation against a rubric.

Suggested validation categories:

- Sufficient evidence.
- Internal consistency.
- Unresolved contradictions.
- Policy consistency.
- Human review requirement.

Store the validation output and model version.

An adverse or unavailable validation result must not convert an uncertain case into a dismissal.

If the API is unavailable, fall back to deterministic completeness checks and human review.

### FR-11: Human Review

Allow compliance analysts to:

- Inspect investigation findings.
- Open supporting evidence.
- Review competing hypotheses.
- Approve or reject recommendations.
- Request additional investigation.
- Record a final disposition.
- Provide corrections.
- Explicitly approve reusable institutional lessons.

Persist original AI recommendations and subsequent human decisions separately.

### FR-12: Institutional Learning

When an analyst approves a reusable lesson:

- Create a versioned memory record.
- Reference the source investigation.
- Store the lesson in Cognee.
- Apply access and temporal restrictions.
- Retrieve it during relevant future investigations.
- Display the retrieved lesson and its contribution.

Memory must support corrections and superseding outdated lessons.

Do not automatically promote an agent-generated conclusion into authoritative institutional knowledge.

---

## 8. Agent Orchestration

Implement an asynchronous, bounded investigation pipeline.

### Stage 1: Initialize

Retrieve alert details, historical financial context and authorized evidence.

### Stage 2: Independent Investigation

Execute Risk and Context investigators in parallel using separate initial prompts.

### Stage 3: Evidence Verification

Validate findings against source evidence and deterministic calculations.

### Stage 4: Conflict Resolution

Identify contradictions and retrieve relevant evidence and Cognee memory.

### Stage 5: Adjudication

Compare supported hypotheses and produce a preliminary recommendation.

### Stage 6: Compliance Validation

Apply deterministic rules and optional Gemini Decision 1 validation.

### Stage 7: Additional Investigation

If necessary, execute one additional targeted evidence retrieval and adjudication round.

### Stage 8: Finalize

Persist results, generate a structured report and route the case to human review.

### Stage 9: Feedback

Upon analyst approval, promote appropriate validated lessons into institutional memory.

### Execution Constraints

- Maximum two investigation rounds, including the initial round.
- Configurable token and API call budgets.
- Read-only access to source financial records.
- Allowlisted tools with validated arguments.
- Structured JSON outputs.
- Configurable investigation timeout.
- Safe fallback to further investigation on failures.
- Idempotent investigation requests.
- Complete structured tool-call and decision logging.

Audit traces should contain tool actions, evidence and decision summaries rather than hidden model reasoning.

---

## 9. Agent Tools

Expose narrowly scoped backend functions.

| Tool | Purpose |
|---|---|
| get_transaction | Retrieve an individual transaction |
| get_account_history | Retrieve bounded historical account activity |
| get_customer_profile | Retrieve synthetic customer information |
| get_transaction_statistics | Calculate historical financial behavior |
| get_entity_network | Retrieve connected entities using Atlas |
| retrieve_evidence | Retrieve a specific supporting document |
| search_case_memory | Retrieve relevant Cognee memory |
| search_external_sources | Retrieve authorized public supporting evidence |
| verify_evidence | Validate referenced evidence |
| check_compliance_rules | Execute deterministic policy checks |

Agents must not have unrestricted database queries, filesystem access or arbitrary code execution.

Every tool call must be logged with its case ID, timestamp, validated arguments and result reference.

---

## 10. Database Design

### Transactions

- transaction_id
- timestamp
- sender_account_id
- recipient_account_id
- amount_sent
- amount_received
- sending_currency
- receiving_currency
- payment_method

### Accounts

- account_id
- bank_id
- customer_id
- account_creation_date
- expected_activity

### Customers

- customer_id
- customer_type
- occupation_or_industry
- account_ids
- verification_status
- risk_classification

### Relationships

- relationship_id
- source_entity_id
- target_entity_id
- relationship_type
- evidence_ids
- verification_status
- valid_from

### Alerts

- alert_id
- transaction_id
- triggered_indicators
- initial_risk_score
- status
- created_at

### Evidence

- evidence_id
- case_id
- source_type
- source_reference
- content_hash
- associated_entities
- verification_status
- retrieved_at

### Investigations

- investigation_id
- alert_id
- risk_findings
- context_findings
- conflicts
- retrieved_memory_ids
- adjudication
- compliance_results
- secondary_validation
- evidence_ids
- recommendation
- investigation_duration
- model_versions
- status

### Human Reviews

- review_id
- investigation_id
- analyst_id
- original_recommendation
- final_disposition
- correction
- reviewed_at
- memory_promotion_approved

### Memory Registry

- memory_id
- cognee_reference
- source_investigation_id
- lesson
- approval_status
- version
- valid_from
- supersedes_memory_id

Create indexes for account IDs, transaction timestamps, case IDs and relationship source and target identifiers.

Ground-truth evaluation labels must be stored outside the agent-accessible database.

---

## 11. Backend API

Use FastAPI with Pydantic request and response schemas.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Service and integration availability |
| GET | /alerts | Retrieve alert queue |
| GET | /alerts/{id} | Retrieve alert details |
| POST | /investigations | Start investigation |
| GET | /investigations/{id} | Retrieve investigation |
| GET | /investigations/{id}/events | Retrieve or stream progress |
| GET | /investigations/{id}/graph | Retrieve financial relationship graph |
| GET | /investigations/{id}/evidence | Retrieve supporting evidence |
| POST | /investigations/{id}/review | Record analyst decision |
| POST | /memory/promote | Approve and store institutional lesson |
| GET | /metrics | Retrieve measured evaluation results |

Use simple polling for investigation progress initially. Implement server-sent events only if time permits.

Include consistent error handling, request validation and integration status reporting.

---

## 12. Frontend Requirements

Build a professional financial compliance dashboard with a clear, functional design.

### 12.1 Overview Dashboard

Display:

- Total baseline alerts.
- Pending and completed investigations.
- Recommended dismissals.
- Recommended escalations.
- Cases requiring further investigation.
- Measured false-positive reduction.
- Measured true-positive retention.
- Average investigation duration.

Clearly distinguish measured results from illustrative demonstration data.

### 12.2 Alert Queue

Display a sortable table containing:

- Transaction ID.
- Sender and recipient.
- Transaction amount and currency.
- Original alert reason.
- Initial risk score.
- Investigation status.
- Final recommendation.

Allow analysts to select and investigate individual alerts.

### 12.3 Investigation Workspace

The primary product screen should contain:

**Transaction Overview**

Transaction details, customer context and original alert indicators.

**Financial Network**

Interactive graph showing connected accounts, businesses and supporting relationships.

**Competing Investigations**

Side-by-side risk and context agent findings with citations.

**Conflict Resolution**

Explicitly display disputed claims, supporting evidence and how disagreements were resolved.

**Institutional Memory**

Display relevant historical lessons retrieved through Cognee and their associated source investigations.

**Final Recommendation**

Show the adjudicator's recommendation, deterministic compliance results, unresolved uncertainties and evidence.

### 12.4 Human Review Interface

Provide controls to:

- Approve recommendation.
- Reject recommendation.
- Request additional investigation.
- Enter corrections.
- Approve institutional memory updates.

### 12.5 Evaluation Dashboard

Compare:

1. Baseline monitoring system.
2. Single-agent investigator.
3. Competing-agent investigation platform.

Display underlying case counts, metrics, sample size, latency and evaluation limitations.

### 12.6 Design Guidelines

- Use neutral financial dashboard styling.
- Prioritize evidence and readability.
- Use red for escalation, amber for uncertainty and green for recommended dismissal.
- Clearly differentiate verified facts, agent hypotheses and human decisions.
- Avoid decorative animations that distract from the investigation.
- Ensure all primary controls are functional.

---

## 13. Evaluation Methodology

The product must demonstrate measurable false-positive reduction rather than relying solely on scripted examples.

### 13.1 Comparison Groups

**Baseline**

Existing simulated statistical AML monitoring system.

**Single-Agent Investigator**

One Gemini investigator with access to the same authorized financial evidence and compliance safeguards.

**Competing-Agent Investigator**

The proposed risk, context and adjudication architecture with Cognee retrieval.

Use the same held-out alerts for all groups.

Provide comparable evidence access and report differences in total model calls, tokens and latency.

### 13.2 Primary Metrics

**False-positive reduction**

Legitimate baseline alerts recommended for dismissal divided by the total number of legitimate baseline alerts.

**True-positive retention**

Genuine laundering baseline alerts retained for escalation or further investigation divided by the total number of genuine laundering baseline alerts.

**Missed laundering alerts**

Number of genuine laundering baseline alerts incorrectly recommended for dismissal.

**Residual alert precision**

Genuine laundering alerts remaining after investigation divided by all retained alerts.

**Investigation duration**

Wall-clock time required to complete each investigation.

**Evidence traceability**

Percentage of substantive findings supported by valid evidence references.

### 13.3 Target Metrics

| Metric | Engineering target |
|---|---|
| False-positive reduction | 50% or greater |
| True-positive retention | 100% on the evaluated sample |
| Evidence traceability | 100% |
| Average investigation duration | Under 60 seconds |
| Unsupported mandatory-rule overrides | Zero |

These are goals, not guaranteed results.

Report actual outcomes even when targets are missed.

### 13.4 Evaluation Constraints

- Start with a small held-out benchmark that fits available model quotas.
- Include both legitimate alerts and genuine laundering alerts.
- Report exact class counts and selection methodology.
- Count further-investigation cases as retained alerts.
- Count failures and timeouts as requiring further investigation.
- Do not tune thresholds on held-out evaluation outcomes.
- Do not claim that synthetic benchmark results establish production banking performance.
- True-positive retention is conditional on the baseline having detected the transaction.

A curated or enriched sample must be explicitly described as such. Do not use its precision or alert-reduction percentage as a population-wide banking estimate.

### 13.5 Institutional Memory Experiment

Conduct a separate demonstration of feedback-driven improvement.

1. Investigate a synthetic historical case.
2. Record a human correction.
3. Promote the correction into Cognee.
4. Investigate a distinct but related subsequent case.
5. Compare results with institutional memory disabled and enabled.
6. Report whether the retrieved lesson improved the recommendation, evidence quality or investigation efficiency.

Use different transactions and avoid directly exposing the expected answer through memory.

If possible, repeat across multiple related cases.

---

## 14. Security and Reliability

- Use synthetic financial data only.
- Store API credentials in environment variables or Coder Secrets.
- Restrict database permissions.
- Validate tool-call arguments.
- Scope evidence retrieval and memory access.
- Reject unsupported evidence references.
- Prevent prompt injection from retrieved documents.
- Enforce deterministic compliance safeguards.
- Preserve uncertain cases for human review.
- Log model versions and policy versions.
- Separate investigation outputs from evaluation labels.
- Apply timeouts and bounded retries.
- Never execute actual financial transactions.

The prototype must not claim comprehensive regulatory certification, production readiness or guaranteed fraud prevention.

---

## 15. Repository Structure

    /
      backend/
        app/
          main.py
          config.py
          schemas.py
          database.py
          agents/
            risk.py
            context.py
            adjudicator.py
            orchestrator.py
          tools/
            transactions.py
            network.py
            evidence.py
            memory.py
          services/
            compliance.py
            conflict_resolution.py
            validation.py
            storage.py
          routes/
            alerts.py
            investigations.py
            reviews.py
            metrics.py
        tests/
        requirements.txt
      frontend/
        app/
        components/
        lib/
      data/
        fixtures/
        scripts/
      evaluation/
        baseline.py
        benchmark.py
        metrics.py
      docs/
        architecture.md
        sponsor_integrations.md
      .env.example
      README.md

Keep raw datasets, API credentials and sensitive artifacts out of Git.

Provide clear instructions for running the application and executing benchmarks.

---

## 16. MVP Prioritization

### P0: Required for Submission

- Working Coder environment.
- MongoDB Atlas transaction storage.
- Baseline AML alert generation.
- MongoDB financial context and network queries.
- Independent risk and context agents.
- Structured evidence validation.
- Cognee institutional memory retrieval.
- Conflict-resolution workflow.
- Adjudication agent.
- Deterministic compliance rules.
- Human review and approved memory promotion.
- Functional investigation dashboard.
- Measured benchmark results.

Attempt Gemini Decision 1 integration early, but retain a safe deterministic fallback.

### P1: High-Value Enhancements

- Interactive financial network visualization.
- Archil persistent evidence storage.
- Atlas Vector Search.
- Local Gemma 4 redaction.
- Improved live investigation visualization.
- Single-agent comparison if not completed in the primary benchmark.

### P2: Optional Enhancements

- Nimble or You.com external research.
- Downloadable investigation reports.
- Continuous customer monitoring.
- Additional regulatory policies.
- Draft suspicious activity reports.
- Estimated operational cost savings.

Do not implement optional features until the core investigation workflow is functional.

---

## 17. Team Responsibilities

### Developer 1: Data, MongoDB and Evaluation

- Download and process the IBM AML dataset.
- Generate baseline alerts.
- Configure MongoDB Atlas.
- Implement aggregation pipelines and graph traversal.
- Maintain isolated evaluation labels.
- Build the benchmark harness.
- Calculate measured metrics.

### Developer 2: AI Agents and Compliance

- Configure Gemini APIs.
- Implement risk and context investigators.
- Implement adjudication and orchestration.
- Develop structured evidence validation.
- Implement deterministic compliance checks.
- Integrate Gemini Decision 1 where available.

### Developer 3: Cognee and Evidence Infrastructure

- Implement session and institutional memory.
- Develop conflict-resolution support.
- Implement analyst-approved memory promotion.
- Build evidence retrieval tools.
- Integrate Archil when the core workflow is stable.
- Implement optional local redaction if time permits.

### Developer 4: Frontend and Demonstration

- Build the dashboard and alert queue.
- Implement the investigation workspace.
- Display competing agent findings.
- Build the relationship visualization.
- Implement human review controls.
- Display benchmark results.
- Prepare the final pitch and demonstration.

All developers must agree on shared schemas and API contracts before implementation.

---

## 18. Execution Plan

Use the remaining hackathon time rather than assuming a fresh 5.5-hour build window.

### Phase 1: Immediate Setup

- Register for Coder.
- Create the shared repository.
- Provision MongoDB Atlas.
- Obtain Gemini and Cognee credentials.
- Agree on API schemas and sample data.
- Assign modules to each developer.

### Phase 2: Functional Vertical Slice

Complete one transaction investigation end-to-end using minimal data.

The alert should enter the system, trigger both agents, generate evidence-backed findings and receive a recommendation.

Persist the investigation and display it in the frontend.

### Phase 3: Differentiation

- Implement MongoDB network traversal.
- Implement Cognee memory retrieval.
- Demonstrate conflicting findings.
- Implement approved institutional learning.
- Add secondary validation if available.

### Phase 4: Evaluation and Stabilization

- Run the held-out evaluation.
- Verify metrics.
- Test missing evidence and failed API calls.
- Confirm that mandatory rules cannot be overridden.
- Complete the single-agent comparison where feasible.

### Phase 5: Final Demonstration

Reserve the final 30 minutes before submission for:

- Integration testing.
- Demo rehearsal.
- README completion.
- Sponsor integration documentation.
- Submission preparation.

Avoid adding new dependencies during this period.

---

## 19. Demonstration Scenarios

### Scenario A: Legitimate Transaction

A transaction triggers an anomaly alert. The Context Investigator identifies a documented legitimate explanation, while the Risk Investigator identifies initial concerns.

The adjudicator verifies the supporting evidence and recommends dismissal if mandatory checks pass.

### Scenario B: Genuine AML Concern

Investigators uncover substantive risk indicators or verified compliance concerns that cannot be adequately explained.

The system recommends escalation.

### Scenario C: Conflicting or Missing Evidence

Both agents reach competing conclusions, but supporting evidence remains incomplete.

The system recommends further investigation.

### Scenario D: Institutional Learning

An analyst corrects an investigation finding and approves a reusable lesson.

A subsequent investigation retrieves that lesson through Cognee and demonstrates how it informs a distinct case.

The system must still independently verify evidence for the new transaction.

---

## 20. Final Demo Sequence

1. Introduce the false-positive AML investigation problem.
2. Display the bank's existing alert queue.
3. Select a flagged transaction.
4. Run the independent Risk and Context investigators.
5. Display MongoDB financial relationships.
6. Show conflicting findings and their supporting evidence.
7. Demonstrate Cognee-assisted conflict resolution.
8. Display the compliance validation and final recommendation.
9. Record a human analyst correction.
10. Demonstrate institutional memory retrieval in a subsequent case.
11. Present measured benchmark results.
12. Explain the contribution of each implemented sponsor technology.

If network connectivity fails, display previously recorded genuine application outputs and clearly identify them as recorded results.

---

## 21. Acceptance Criteria

The MVP is complete when:

- An analyst can initiate an investigation from the dashboard.
- MongoDB Atlas retrieves financial context and connected entities.
- Both investigators independently generate structured findings.
- Findings contain valid evidence references.
- Conflicts are resolved or explicitly preserved as uncertainty.
- Cognee retrieves relevant authorized historical memory.
- Analyst-approved lessons can be persisted and retrieved.
- The adjudicator produces an evidence-backed recommendation.
- Mandatory policy checks cannot be overridden.
- Missing evidence prevents unsupported dismissal.
- Investigation results are persisted.
- Evaluation labels remain inaccessible to agents.
- Benchmark results are calculated from actual outputs.
- Synthetic demonstration scenarios execute successfully.
- Sponsor integrations are documented accurately.

---

## 22. Sponsor Competition Strategy

### MongoDB Atlas

Demonstrate native financial relationship traversal and historical transaction analysis. If implemented, also demonstrate semantic case retrieval using Atlas Vector Search.

### Cognee

Demonstrate both explicitly stated competition criteria:

- Resolving conflicting agent findings.
- Improving future investigations using human-approved institutional memory.

### Google DeepMind

Demonstrate structured reasoning, tool-based investigations and separation between model reasoning and mandatory compliance enforcement.

### Coder

Demonstrate reproducible development, parallel team workflows, remotely executed evaluation and a running application.

### Archil

If integrated, demonstrate shared persistent evidence and audit artifacts accessible across investigation processes or workspaces.

Only claim sponsor integrations that have been implemented and tested.

---

## 23. Product Pitch

Banks already invest heavily in detecting financial crime, but investigating suspicious transaction alerts remains expensive and time-consuming.

Our platform introduces an agentic investigation layer that independently evaluates competing explanations for suspicious transactions, verifies evidence and resolves conflicting findings.

Unlike conventional investigation systems that repeatedly start from scratch, our platform builds institutional memory from human-approved compliance decisions, helping subsequent investigations benefit from previous experience.

By reducing false-positive alerts while preserving genuine financial crime concerns, we aim to lower compliance costs and allow investigators to focus on the cases that matter most.

We automate the investigation while keeping consequential decisions in the hands of the financial institution.

---

## 24. Sponsor Resources

MongoDB Atlas:
- Credit code: MKT-BUILDERS-100
- https://www.mongodb.com/docs/atlas/architecture/current/solutions-library/aml-network-analysis/

Cognee:
- Coupon: AI_NY_35
- https://docs.cognee.ai/

Coder:
- https://coder.c1.workshop.cdr.dev
- Tech Stack Builder template
- Minimum two hours of workspace usage for prize eligibility

Archil:
- https://console.archil.com/redeem?code=financehack

Google Gemini:
- https://aistudio.google.com/
- Sponsor-provided Gemini and Gemma builder guide
- Verify API model identifiers, available endpoints and quotas before integration

IBM AML Dataset:
- https://www.kaggle.com/datasets/ealtman2019/ibm-transactions-for-anti-money-laundering-aml

---

## 25. Implementation Instructions for Coding Agents

Before writing code:

1. Read this PRD completely.
2. Identify the assigned module and its dependencies.
3. Review existing repository files and shared schemas.
4. Verify required sponsor SDKs and API capabilities.
5. Implement P0 requirements before optional enhancements.
6. Use simple, maintainable code and descriptive comments.
7. Write tests for critical compliance and evidence validation logic.
8. Use synthetic fixtures to unblock parallel development.
9. Never fabricate API responses, benchmark results or completed integrations.
10. Document any fallbacks and incomplete requirements.

The primary objective is a working, measurable, evidence-grounded investigation system rather than maximizing the number of integrated technologies.