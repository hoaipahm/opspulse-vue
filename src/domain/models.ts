export type RegionCode = 'HN-DD' | 'HN-CG' | 'HN-TL' | 'HN-HM';

export type ServiceStatus = 'HEALTHY' | 'DEGRADED' | 'CRITICAL';

export type IncidentPriority = 'P1' | 'P2' | 'P3';

export type IncidentStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export type SlaBreachState = 'ON_TRACK' | 'AT_RISK' | 'BREACHED' | 'MET';

export type RolloutStage = 'SURVEY' | 'INTEGRATION' | 'UAT' | 'HANDOVER';

export type RedactionKind =
  | 'API_KEY_OR_TOKEN'
  | 'DB_CREDENTIAL_URI'
  | 'EMAIL_ADDRESS'
  | 'VN_PHONE_NUMBER'
  | 'IPV4_ADDRESS';

export interface ServiceNode {
  readonly id: string;
  readonly name: string;
  readonly region: RegionCode;
  readonly regionLabel: string;
  readonly endpoint: string;
  readonly uptimePercent: number;
  readonly latencyMs: number;
  readonly errorRatePercent: number;
  readonly status: ServiceStatus;
  readonly lastCheckedAt: string;
  readonly version: string;
  readonly source?: 'SYNTHETIC' | 'SPORT_BKI_LIVE';
}

export interface IncidentTicket {
  readonly id: string;
  readonly title: string;
  readonly serviceId: string;
  readonly serviceName: string;
  readonly region: RegionCode;
  readonly priority: IncidentPriority;
  readonly status: IncidentStatus;
  readonly assignee: string;
  readonly createdAt: string;
  readonly slaDeadline: string;
  readonly description: string;
  readonly verifiedRootCause?: string;
  readonly remediationPlan?: string;
  readonly aiVerifiedBy?: string;
  readonly aiVerifiedAt?: string;
}

export interface RedactionFinding {
  readonly kind: RedactionKind;
  readonly placeholder: string;
  readonly count: number;
}

export interface RedactionResult {
  readonly originalLength: number;
  readonly sanitizedText: string;
  readonly findings: RedactionFinding[];
  readonly totalRedacted: number;
  readonly promptInjectionWarnings: string[];
  readonly isSafeForExternalAi: boolean;
}

export interface TriagePromptContext {
  readonly serviceName: string;
  readonly region: RegionCode;
  readonly priority: IncidentPriority;
  readonly environment: 'staging' | 'production';
}

export interface AiTriageDraft {
  readonly sourceMode: 'LOCAL_DETERMINISTIC' | 'EXTERNAL_BYOK';
  readonly generatedPrompt: string;
  readonly suspectedCategory: string;
  readonly rootCauseHypothesis: string;
  readonly verificationSteps: string[];
  readonly remediationSteps: string[];
  readonly limitationsNote: string;
  readonly redactionSummary: RedactionResult;
}

export interface RolloutChecklistItem {
  readonly id: string;
  readonly label: string;
  readonly completed: boolean;
}

export interface BranchRollout {
  readonly id: string;
  readonly branchName: string;
  readonly region: RegionCode;
  readonly stage: RolloutStage;
  readonly leadEngineer: string;
  readonly targetDate: string;
  readonly checklist: RolloutChecklistItem[];
  readonly handoverNotes: string;
}

export interface SportBkiHealthPayload {
  readonly status: 'UP' | 'DOWN';
  readonly database: string;
  readonly redis: string;
  readonly currency?: string;
  readonly timezone?: string;
  readonly docs?: string;
  readonly timestamp?: string;
  readonly error?: string;
}

export interface SportBkiVenueSummary {
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly district: string | null;
  readonly city: string | null;
  readonly tenantName: string;
  readonly courtCount: number;
  readonly minPrice: number | null;
  readonly maxPrice: number | null;
  readonly avgRating: number | null;
  readonly reviewCount: number;
  readonly weatherClosureBanner: string | null;
}

export interface SportBkiSportSummary {
  readonly id: string;
  readonly code: string;
  readonly nameVi: string;
  readonly activeCourtCount: number;
}

export interface SportBkiSyncSnapshot {
  readonly baseUrl: string;
  readonly syncedAt: string;
  readonly latencyMs: number;
  readonly health: SportBkiHealthPayload;
  readonly venues: SportBkiVenueSummary[];
  readonly sports: SportBkiSportSummary[];
  readonly mappedNodes: ServiceNode[];
}

export interface OpsPersistedState {
  readonly version: number;
  readonly services: ServiceNode[];
  readonly incidents: IncidentTicket[];
  readonly rollouts: BranchRollout[];
}
