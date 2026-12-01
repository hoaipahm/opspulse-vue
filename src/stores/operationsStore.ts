import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { AppError, ValidationError } from '@/domain/errors';
import type {
  BranchRollout,
  IncidentPriority,
  IncidentStatus,
  IncidentTicket,
  OpsPersistedState,
  RolloutStage,
  ServiceNode,
  SportBkiSyncSnapshot,
} from '@/domain/models';
import { createSeedData } from '@/domain/seedData';
import { AiTriageService } from '@/services/AiTriageService';
import { CsvExporter } from '@/services/CsvExporter';
import { IncidentEvaluator } from '@/services/IncidentEvaluator';
import { LogRedactor } from '@/services/LogRedactor';
import { SlaCalculator, type SlaEvaluation } from '@/services/SlaCalculator';
import { SportBkiConnector } from '@/services/SportBkiConnector';
import { StorageRepository } from '@/services/StorageRepository';

const STORAGE_KEY = 'opspulse.state.v1';
const SPORT_BKI_URL_KEY = 'opspulse.sportbki.url.v1';

function isValidPersistedState(raw: unknown): raw is OpsPersistedState {
  if (typeof raw !== 'object' || raw === null) {
    return false;
  }
  const candidate = raw as Partial<OpsPersistedState>;
  return (
    candidate.version === 1 &&
    Array.isArray(candidate.services) &&
    Array.isArray(candidate.incidents) &&
    Array.isArray(candidate.rollouts)
  );
}

function isStringValue(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.trim().length > 0;
}

export const useOperationsStore = defineStore('operations', () => {
  const slaCalculator = new SlaCalculator();
  const incidentEvaluator = new IncidentEvaluator();
  const logRedactor = new LogRedactor();
  const aiTriageService = new AiTriageService(logRedactor);
  const csvExporter = new CsvExporter();
  const sportBkiConnector = new SportBkiConnector();
  const storageRepo = new StorageRepository<OpsPersistedState>(STORAGE_KEY);
  const urlRepo = new StorageRepository<string>(SPORT_BKI_URL_KEY);

  const initialLoad = storageRepo.load(isValidPersistedState, () => createSeedData());
  const initialUrlLoad = urlRepo.load(isStringValue, () => 'http://localhost:4000');

  const services = ref<ServiceNode[]>(initialLoad.data.services);
  const incidents = ref<IncidentTicket[]>(initialLoad.data.incidents);
  const rollouts = ref<BranchRollout[]>(initialLoad.data.rollouts);
  const recoveredFromCorruption = ref<boolean>(initialLoad.recoveredFromCorruption);
  const nowTickMs = ref<number>(Date.now());

  const sportBkiUrl = ref<string>(initialUrlLoad.data);
  const sportBkiSnapshot = ref<SportBkiSyncSnapshot | null>(null);
  const sportBkiSyncing = ref<boolean>(false);
  const sportBkiError = ref<string>('');

  const connectionMode = computed<'SPORT_BKI_LIVE' | 'LOCAL_DEMO'>(() =>
    sportBkiSnapshot.value ? 'SPORT_BKI_LIVE' : 'LOCAL_DEMO',
  );

  function persistState(): void {
    storageRepo.save({
      version: 1,
      services: services.value,
      incidents: incidents.value,
      rollouts: rollouts.value,
    });
  }

  function refreshClock(timestampMs = Date.now()): void {
    nowTickMs.value = timestampMs;
  }

  async function syncSportBki(customUrl?: string): Promise<SportBkiSyncSnapshot | null> {
    sportBkiError.value = '';
    sportBkiSyncing.value = true;
    try {
      const targetUrl = customUrl ?? sportBkiUrl.value;
      const snapshot = await sportBkiConnector.fetchSnapshot(targetUrl);
      sportBkiUrl.value = snapshot.baseUrl;
      urlRepo.save(snapshot.baseUrl);
      sportBkiSnapshot.value = snapshot;

      const nonSportBkiNodes = services.value.filter(
        (node) => node.source !== 'SPORT_BKI_LIVE' && !node.id.startsWith('sportbki-'),
      );
      services.value = [...snapshot.mappedNodes, ...nonSportBkiNodes];
      persistState();
      return snapshot;
    } catch (error) {
      sportBkiError.value =
        error instanceof AppError
          ? error.message
          : 'Không thể đồng bộ dữ liệu từ Sport BKI backend.';
      return null;
    } finally {
      sportBkiSyncing.value = false;
    }
  }

  function disconnectSportBki(): void {
    sportBkiSnapshot.value = null;
    sportBkiError.value = '';
    services.value = services.value.filter(
      (node) => node.source !== 'SPORT_BKI_LIVE' && !node.id.startsWith('sportbki-'),
    );
    persistState();
  }

  const potentialIncidents = computed(() =>
    incidentEvaluator.findPotentialIncidents(services.value, incidents.value),
  );

  const sortedIncidents = computed(() =>
    slaCalculator.sortByUrgency(incidents.value, nowTickMs.value),
  );

  const slaEvaluationsById = computed<Record<string, SlaEvaluation>>(() => {
    const map: Record<string, SlaEvaluation> = {};
    for (const ticket of incidents.value) {
      map[ticket.id] = slaCalculator.evaluate(ticket, nowTickMs.value);
    }
    return map;
  });

  const operationalSummary = computed(() => {
    const totalServices = services.value.length;
    const unhealthyServices = services.value.filter(
      (service) => incidentEvaluator.evaluateNode(service).computedStatus !== 'HEALTHY',
    ).length;
    const activeIncidents = incidents.value.filter((ticket) => ticket.status !== 'RESOLVED');
    const atRiskOrBreached = activeIncidents.filter((ticket) => {
      const state = slaEvaluationsById.value[ticket.id]?.state;
      return state === 'AT_RISK' || state === 'BREACHED';
    }).length;

    const totalChecklist = rollouts.value.reduce((acc, item) => acc + item.checklist.length, 0);
    const doneChecklist = rollouts.value.reduce(
      (acc, item) => acc + item.checklist.filter((chk) => chk.completed).length,
      0,
    );
    const rolloutReadinessPercent =
      totalChecklist === 0 ? 0 : Math.round((doneChecklist / totalChecklist) * 100);

    return {
      totalServices,
      unhealthyServices,
      activeIncidentsCount: activeIncidents.length,
      atRiskOrBreached,
      rolloutReadinessPercent,
    };
  });

  function evaluateServiceNode(node: ServiceNode) {
    return incidentEvaluator.evaluateNode(node);
  }

  function formatSlaRemaining(minutes: number): string {
    return slaCalculator.formatRemaining(minutes);
  }

  function simulateLatencySpike(serviceId: string): void {
    const nowIso = new Date().toISOString();
    services.value = services.value.map((service) => {
      if (service.id !== serviceId) {
        return service;
      }
      const nextLatency = Math.max(service.latencyMs + 520, 1080);
      const nextErrorRate = Number(Math.max(service.errorRatePercent + 3.1, 4.6).toFixed(2));
      const updated: ServiceNode = {
        ...service,
        latencyMs: nextLatency,
        errorRatePercent: nextErrorRate,
        uptimePercent: Number(Math.max(service.uptimePercent - 1.4, 96.2).toFixed(2)),
        lastCheckedAt: nowIso,
        status: 'CRITICAL',
      };
      return {
        ...updated,
        status: incidentEvaluator.evaluateNode(updated).computedStatus,
      };
    });
    persistState();
  }

  function restoreServiceHealth(serviceId: string): void {
    const nowIso = new Date().toISOString();
    services.value = services.value.map((service) => {
      if (service.id !== serviceId) {
        return service;
      }
      return {
        ...service,
        latencyMs: 74,
        errorRatePercent: 0.15,
        uptimePercent: 99.95,
        status: 'HEALTHY',
        lastCheckedAt: nowIso,
      };
    });
    persistState();
  }

  function createIncident(input: {
    title: string;
    serviceId: string;
    priority: IncidentPriority;
    assignee: string;
    description: string;
  }): IncidentTicket {
    const title = input.title.trim();
    const assignee = input.assignee.trim();
    const description = input.description.trim();

    if (title.length < 5) {
      throw new ValidationError('Tiêu đề sự cố phải có ít nhất 5 ký tự.');
    }
    if (!assignee) {
      throw new ValidationError('Vui lòng chỉ định kỹ sư phụ trách.');
    }
    if (description.length < 10) {
      throw new ValidationError('Mô tả sự cố cần tối thiểu 10 ký tự để phục vụ điều tra.');
    }

    const service = services.value.find((item) => item.id === input.serviceId);
    if (!service) {
      throw new ValidationError('Dịch vụ được chọn không tồn tại.');
    }

    const createdAt = new Date().toISOString();
    const slaDeadline = slaCalculator.computeDeadlineIso(createdAt, input.priority);
    const nextNumber = String(143 + incidents.value.length).padStart(4, '0');
    const newTicket: IncidentTicket = {
      id: `INC-2026-${nextNumber}`,
      title,
      serviceId: service.id,
      serviceName: service.name,
      region: service.region,
      priority: input.priority,
      status: 'OPEN',
      assignee,
      createdAt,
      slaDeadline,
      description,
    };

    incidents.value = [newTicket, ...incidents.value];
    persistState();
    return newTicket;
  }

  function updateIncidentStatus(incidentId: string, status: IncidentStatus): void {
    incidents.value = incidents.value.map((ticket) =>
      ticket.id === incidentId ? { ...ticket, status } : ticket,
    );
    persistState();
  }

  function attachVerifiedAiReport(
    incidentId: string,
    payload: { verifiedRootCause: string; remediationPlan: string; verifiedBy: string },
  ): void {
    const rootCause = payload.verifiedRootCause.trim();
    const remediation = payload.remediationPlan.trim();
    const verifier = payload.verifiedBy.trim();

    if (!rootCause || !remediation || !verifier) {
      throw new ValidationError(
        'Phải điền đầy đủ nguyên nhân đã kiểm chứng, phương án xử lý và tên kỹ sư xác nhận.',
      );
    }

    const verifiedAt = new Date().toISOString();
    incidents.value = incidents.value.map((ticket) =>
      ticket.id === incidentId
        ? {
            ...ticket,
            verifiedRootCause: rootCause,
            remediationPlan: remediation,
            aiVerifiedBy: verifier,
            aiVerifiedAt: verifiedAt,
            status: ticket.status === 'OPEN' ? 'IN_PROGRESS' : ticket.status,
          }
        : ticket,
    );
    persistState();
  }

  function toggleRolloutChecklist(rolloutId: string, checklistId: string): void {
    rollouts.value = rollouts.value.map((rollout) => {
      if (rollout.id !== rolloutId) {
        return rollout;
      }
      const nextChecklist = rollout.checklist.map((item) =>
        item.id === checklistId ? { ...item, completed: !item.completed } : item,
      );
      return { ...rollout, checklist: nextChecklist };
    });
    persistState();
  }

  function updateRolloutStage(rolloutId: string, stage: RolloutStage): void {
    rollouts.value = rollouts.value.map((rollout) =>
      rollout.id === rolloutId ? { ...rollout, stage } : rollout,
    );
    persistState();
  }

  function exportIncidentsCsv(list: readonly IncidentTicket[] = sortedIncidents.value): string {
    const headers = [
      'Mã sự cố',
      'Tiêu đề',
      'Dịch vụ',
      'Địa bàn',
      'Mức độ',
      'Trạng thái',
      'Kỹ sư phụ trách',
      'Hạn SLA (ISO)',
      'Kỹ sư xác nhận AI',
    ];
    const rows = list.map((ticket) => [
      ticket.id,
      ticket.title,
      ticket.serviceName,
      ticket.region,
      ticket.priority,
      ticket.status,
      ticket.assignee,
      ticket.slaDeadline,
      ticket.aiVerifiedBy ?? 'Chưa gắn phân tích AI',
    ]);
    return csvExporter.serialize(headers, rows);
  }

  function resetDemoData(): void {
    const seed = createSeedData();
    services.value = seed.services;
    incidents.value = seed.incidents;
    rollouts.value = seed.rollouts;
    sportBkiSnapshot.value = null;
    sportBkiError.value = '';
    recoveredFromCorruption.value = false;
    persistState();
  }

  return {
    services,
    incidents,
    rollouts,
    recoveredFromCorruption,
    sportBkiUrl,
    sportBkiSnapshot,
    sportBkiSyncing,
    sportBkiError,
    connectionMode,
    potentialIncidents,
    sortedIncidents,
    slaEvaluationsById,
    operationalSummary,
    logRedactor,
    aiTriageService,
    sportBkiConnector,
    evaluateServiceNode,
    formatSlaRemaining,
    refreshClock,
    syncSportBki,
    disconnectSportBki,
    simulateLatencySpike,
    restoreServiceHealth,
    createIncident,
    updateIncidentStatus,
    attachVerifiedAiReport,
    toggleRolloutChecklist,
    updateRolloutStage,
    exportIncidentsCsv,
    resetDemoData,
  };
});
