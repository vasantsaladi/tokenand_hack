# EDD.md — Sentinel Data Model

## Overview

Sentinel stores synthetic BSA/AML investigation data in MongoDB Atlas database
`sentinel` (configurable via `MONGODB_DB`).

- Client: `lib/mongodb.ts` / `lib/db.ts`
- Agent tools: `lib/agent/tools.ts`
- Investigation loop: `lib/agent/investigate.ts`

## Collections

### entities

| Field | BSON Type | Required | Description |
| --- | --- | --- | --- |
| `_id` | `string` | Yes | Stable synthetic id |
| `type` | `string` | Yes | `person` \| `company` |
| `name` | `string` | Yes | Display name |
| `aliases` | `string[]` | Yes | Alternate spellings |
| `country` | `string` | Yes | ISO-ish country code |
| `dateOfBirth` | `string` | No | Persons only |
| `incorporationDate` | `string` | No | Companies only |
| `riskTags` | `string[]` | Yes | Demo risk markers |
| `embedding` | `number[]` | No | Optional vector |

### ownership

| Field | Type | Description |
| --- | --- | --- |
| `ownerId` | string | Entity id |
| `ownedId` | string | Entity id |
| `percent` | number | Ownership % |
| `role` | string | `shareholder` \| `director` \| `ubo` |
| `source` | string | Provenance |

### accounts

| Field | Type | Description |
| --- | --- | --- |
| `accountId` | string | Unique account id |
| `holderEntityId` | string | Entity id |
| `bank` | string | Bank name |
| `country` | string | Country |
| `openedAt` | date | Open date |

### transactions

| Field | Type | Description |
| --- | --- | --- |
| `txId` | string | Unique tx id |
| `fromAccount` / `toAccount` | string | Account ids |
| `amount` | number | Amount |
| `currency` | string | e.g. USD |
| `timestamp` | date | When |
| `channel` | string | wire / ach / cash |
| `memo` | string | Narrative |

### sanctions

| Field | Type | Description |
| --- | --- | --- |
| `name` / `aliases` | string / string[] | Listed names |
| `program` | string | OFAC SDN / EU / UN |
| `country` | string | Listed country |
| `listedAt` | date | Listing date |
| `sourceUrl` | string | Citation URL |

### news

| Field | Type | Description |
| --- | --- | --- |
| `entityName` | string | Subject |
| `headline` / `snippet` / `url` | string | Article fields |
| `publishedAt` | date | Publish date |
| `sentiment` | string | `adverse` \| `neutral` |

### alerts

| Field | Type | Description |
| --- | --- | --- |
| `alertId` | string | Unique alert id |
| `txId` | string | Flagged transaction |
| `ruleTriggered` | string | Rule name |
| `riskScore` | number | 0–100 |
| `status` | string | open / investigating / dismissed / escalated |
| `createdAt` | date | Created |
| `scenario` / `scenarioExpected` | string | Demo metadata |

### investigations

| Field | Type | Description |
| --- | --- | --- |
| `alertId` | string | Linked alert |
| `status` | string | running / complete / error |
| `steps[]` | object | Tool call log |
| `evidence[]` | object | Cited facts E1… |
| `entityGraph` | object | `{ nodes[], edges[] }` |
| `findings[]` | string[] | Narrative findings |
| `violations[]` | object | Typology assessments |
| `recommendation` | string | DISMISS \| ESCALATE |
| `confidence` | number | 0–1 |
| `reportMarkdown` | string | Cited report |
| `analystDecision` / `analystNote` / `decidedAt` | mixed | Human decision |

### feedback

| Field | Type | Description |
| --- | --- | --- |
| `alertId` | string | Source alert |
| `typology` | string | Primary typology |
| `agentRecommendation` | string | Agent rec |
| `analystDecision` | string | Human decision |
| `analystNote` | string | Note |
| `featuresSummary` | string | Text used for recall |
| `embedding` | number[] | Vector for similarity |

## Mermaid Diagram

```mermaid
erDiagram
    ENTITIES ||--o{ OWNERSHIP : owns
    ENTITIES ||--o{ ACCOUNTS : holds
    ACCOUNTS ||--o{ TRANSACTIONS : from
    ACCOUNTS ||--o{ TRANSACTIONS : to
    TRANSACTIONS ||--o| ALERTS : flags
    ALERTS ||--o{ INVESTIGATIONS : investigates
    INVESTIGATIONS ||--o| FEEDBACK : learns
    ENTITIES ||--o{ NEWS : mentioned
    ENTITIES ||--o{ SANCTIONS : screened_against
```
