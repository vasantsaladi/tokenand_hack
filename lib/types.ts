export type EntityType = "person" | "company";
export type OwnershipRole = "shareholder" | "director" | "ubo";
export type NewsSentiment = "adverse" | "neutral";
export type AlertStatus =
  | "open"
  | "investigating"
  | "dismissed"
  | "escalated"
  | "further_investigation";

/** PRD FR-08 dispositions */
export type Recommendation =
  | "DISMISS"
  | "FURTHER_INVESTIGATION"
  | "ESCALATE";

export interface Entity {
  _id: string;
  type: EntityType;
  name: string;
  aliases: string[];
  country: string;
  dateOfBirth?: string;
  incorporationDate?: string;
  riskTags: string[];
  embedding?: number[];
}

export interface Ownership {
  _id?: string;
  ownerId: string;
  ownedId: string;
  percent: number;
  role: OwnershipRole;
  source: string;
  verificationStatus?: "verified" | "unverified" | "simulated";
}

export interface Account {
  _id?: string;
  accountId: string;
  holderEntityId: string;
  bank: string;
  country: string;
  openedAt: Date | string;
  expectedActivity?: string;
}

export interface Transaction {
  _id?: string;
  txId: string;
  fromAccount: string;
  toAccount: string;
  amount: number;
  currency: string;
  timestamp: Date | string;
  channel: string;
  memo: string;
}

export interface Sanction {
  _id?: string;
  name: string;
  aliases: string[];
  program: string;
  country: string;
  listedAt: Date | string;
  sourceUrl: string;
}

export interface NewsItem {
  _id?: string;
  entityName: string;
  headline: string;
  snippet: string;
  url: string;
  publishedAt: Date | string;
  sentiment: NewsSentiment;
}

export interface Alert {
  _id?: string;
  alertId: string;
  txId: string;
  ruleTriggered: string;
  triggeredIndicators?: string[];
  riskScore: number;
  status: AlertStatus;
  createdAt: Date | string;
  scenario?: string;
  scenarioExpected?: Recommendation | "BORDERLINE";
}

export interface InvestigationStep {
  tool: string;
  input: unknown;
  outputSummary: string;
  timestamp: Date | string;
  agent?: "risk" | "context" | "adjudicator" | "compliance" | "orchestrator";
}

export type EvidenceKind = "fact" | "hypothesis_support" | "historical_lesson" | "external";

export interface Evidence {
  id: string;
  caseId: string;
  claim: string;
  /** Retrieved value / excerpt from the source */
  excerpt: string;
  sourceCollection: string;
  sourceType: string;
  sourceReference: string;
  sourceId?: string;
  url?: string;
  filePath?: string;
  contentHash?: string;
  verificationStatus: "verified" | "unverified" | "external" | "missing" | "rejected";
  retrievedAt: Date | string;
  associatedEntities: string[];
  kind: EvidenceKind;
}

/** Synthetic supporting documents (invoices, contracts, ownership packs) */
export interface SupportingDocument {
  _id?: string;
  documentId: string;
  docType: "invoice" | "contract" | "ownership_extract" | "policy" | "other";
  title: string;
  relatedEntityIds: string[];
  relatedAccountIds?: string[];
  relatedTxIds?: string[];
  filePath: string;
  contentHash: string;
  excerpt: string;
  labeledSynthetic: true;
  available: boolean;
  missingReason?: string;
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  flagged?: boolean;
  amount?: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  label?: string;
  kind: "ownership" | "transfer" | "holds";
  amount?: number;
}

export interface Violation {
  typology: string;
  regulation: string;
  confidence: number;
  evidenceIds: string[];
}

/** Structured investigator output (FR-04 / FR-05) */
export interface AgentFindings {
  hypothesis: string;
  supportedFindings: string[];
  contradictoryEvidence: string[];
  evidenceIds: string[];
  missingInformation: string[];
  recommendedNextSteps: string[];
  lean: Recommendation;
  confidence: number;
}

export interface ConflictRecord {
  claimRisk: string;
  claimContext: string;
  evidenceIdsRisk: string[];
  evidenceIdsContext: string[];
  resolution: "resolved_risk" | "resolved_context" | "unresolved";
  rationale: string;
  memoryLessonIds?: string[];
}

export interface ComplianceResult {
  ruleId: string;
  passed: boolean;
  severity: "info" | "block_dismiss" | "force_escalate";
  message: string;
}

export interface AdjudicationResult {
  recommendation: Recommendation;
  rationale: string;
  supportingEvidenceIds: string[];
  conflicts: ConflictRecord[];
  remainingUncertainties: string[];
  policyCheckResults: ComplianceResult[];
  confidence: number;
}

export interface Investigation {
  _id?: unknown;
  alertId: string;
  status: "running" | "complete" | "error";
  steps: InvestigationStep[];
  evidence: Evidence[];
  entityGraph: { nodes: GraphNode[]; edges: GraphEdge[] };
  riskFindings?: AgentFindings;
  contextFindings?: AgentFindings;
  conflicts?: ConflictRecord[];
  retrievedMemoryIds?: string[];
  /** Full lesson payloads when retrieved (Cognee / Mongo) */
  retrievedLessons?: {
    memoryId: string;
    lesson: string;
    sourceAlertId: string;
    typology: string;
    cogneeReference?: string;
  }[];
  guardEvents?: {
    kind: string;
    detail: string;
    source?: string;
    excerpt?: string;
  }[];
  adjudication?: AdjudicationResult;
  complianceResults?: ComplianceResult[];
  secondaryValidation?: {
    status: "ok" | "adverse" | "unavailable";
    notes: string;
  };
  /** Sponsor / runtime attribution for demo */
  toolAttribution?: {
    mongo: boolean;
    gemini: boolean;
    cognee: boolean;
    heuristicFallback?: boolean;
  };
  findings: string[];
  violations: Violation[];
  recommendation?: Recommendation;
  confidence?: number;
  reportMarkdown?: string;
  analystDecision?: Recommendation;
  analystNote?: string;
  decidedAt?: Date | string;
  memoryPromotionApproved?: boolean;
  promotedLesson?: string;
  error?: string;
  startedAt: Date | string;
  completedAt?: Date | string;
  modelVersions?: { llm?: string; policy?: string };
}

export interface Feedback {
  _id?: string;
  alertId: string;
  typology: string;
  agentRecommendation: Recommendation;
  analystDecision: Recommendation;
  analystNote: string;
  featuresSummary: string;
  embedding?: number[];
  createdAt: Date | string;
}

/** Institutional memory lesson (PRD FR-12 / Cognee-backed registry) */
export interface MemoryLesson {
  _id?: string;
  memoryId: string;
  cogneeReference?: string;
  sourceInvestigationId: string;
  sourceAlertId: string;
  lesson: string;
  typology: string;
  approvalStatus: "approved" | "pending" | "superseded";
  version: number;
  validFrom: Date | string;
  supersedesMemoryId?: string;
  embedding?: number[];
  influencedInvestigations?: string[];
}

export const COLLECTIONS = {
  entities: "entities",
  ownership: "ownership",
  accounts: "accounts",
  transactions: "transactions",
  sanctions: "sanctions",
  news: "news",
  alerts: "alerts",
  investigations: "investigations",
  feedback: "feedback",
  memoryLessons: "memory_lessons",
  documents: "documents",
  /** Ground-truth eval labels — NEVER query from agent tools */
  evalLabels: "eval_labels",
} as const;

export const POLICY_VERSION = "hackathon-aml-v1";
