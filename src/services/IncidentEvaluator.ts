import { ValidationError } from '@/domain/errors';
import type { IncidentPriority, IncidentTicket, ServiceNode, ServiceStatus } from '@/domain/models';

export interface TelemetryThresholds {
  readonly degradedLatencyMs: number;
  readonly criticalLatencyMs: number;
  readonly degradedErrorRatePercent: number;
  readonly criticalErrorRatePercent: number;
  readonly minHealthyUptimePercent: number;
}

export interface NodeAnomalyReport {
  readonly serviceId: string;
  readonly computedStatus: ServiceStatus;
  readonly reasons: string[];
  readonly recommendedPriority: IncidentPriority | null;
}

export interface PotentialIncidentAlert {
  readonly service: ServiceNode;
  readonly report: NodeAnomalyReport;
}

const DEFAULT_THRESHOLDS: TelemetryThresholds = {
  degradedLatencyMs: 350,
  criticalLatencyMs: 1000,
  degradedErrorRatePercent: 1.0,
  criticalErrorRatePercent: 4.0,
  minHealthyUptimePercent: 99.5,
};

/**
 * OOP telemetry evaluator that checks service latency, error rate, and uptime
 * against SLA thresholds to surface potential incidents proactively.
 */
export class IncidentEvaluator {
  private readonly thresholds: TelemetryThresholds;

  constructor(thresholds: TelemetryThresholds = DEFAULT_THRESHOLDS) {
    if (thresholds.degradedLatencyMs >= thresholds.criticalLatencyMs) {
      throw new ValidationError('degradedLatencyMs must be lower than criticalLatencyMs.');
    }
    this.thresholds = { ...thresholds };
  }

  public evaluateNode(node: ServiceNode): NodeAnomalyReport {
    const reasons: string[] = [];
    let isCritical = false;
    let isDegraded = false;

    if (node.latencyMs >= this.thresholds.criticalLatencyMs) {
      isCritical = true;
      reasons.push(`Độ trễ ${node.latencyMs}ms vượt ngưỡng nghiêm trọng (${this.thresholds.criticalLatencyMs}ms)`);
    } else if (node.latencyMs >= this.thresholds.degradedLatencyMs) {
      isDegraded = true;
      reasons.push(`Độ trễ ${node.latencyMs}ms vượt ngưỡng cảnh báo (${this.thresholds.degradedLatencyMs}ms)`);
    }

    if (node.errorRatePercent >= this.thresholds.criticalErrorRatePercent) {
      isCritical = true;
      reasons.push(
        `Tỷ lệ lỗi ${node.errorRatePercent}% vượt ngưỡng nghiêm trọng (${this.thresholds.criticalErrorRatePercent}%)`,
      );
    } else if (node.errorRatePercent >= this.thresholds.degradedErrorRatePercent) {
      isDegraded = true;
      reasons.push(
        `Tỷ lệ lỗi ${node.errorRatePercent}% vượt ngưỡng cảnh báo (${this.thresholds.degradedErrorRatePercent}%)`,
      );
    }

    if (node.uptimePercent < this.thresholds.minHealthyUptimePercent) {
      isDegraded = true;
      reasons.push(
        `Uptime ${node.uptimePercent}% thấp hơn chuẩn (${this.thresholds.minHealthyUptimePercent}%)`,
      );
    }

    const computedStatus: ServiceStatus = isCritical
      ? 'CRITICAL'
      : isDegraded
        ? 'DEGRADED'
        : 'HEALTHY';

    const recommendedPriority: IncidentPriority | null =
      computedStatus === 'CRITICAL' ? 'P1' : computedStatus === 'DEGRADED' ? 'P2' : null;

    return {
      serviceId: node.id,
      computedStatus,
      reasons,
      recommendedPriority,
    };
  }

  public findPotentialIncidents(
    nodes: readonly ServiceNode[],
    existingTickets: readonly IncidentTicket[],
  ): PotentialIncidentAlert[] {
    const activeServiceIds = new Set(
      existingTickets
        .filter((ticket) => ticket.status !== 'RESOLVED')
        .map((ticket) => ticket.serviceId),
    );

    const alerts: PotentialIncidentAlert[] = [];
    for (const node of nodes) {
      const report = this.evaluateNode(node);
      if (report.computedStatus !== 'HEALTHY' && !activeServiceIds.has(node.id)) {
        alerts.push({ service: node, report });
      }
    }

    return alerts.sort((a, b) => {
      const rank = (s: ServiceStatus): number => (s === 'CRITICAL' ? 0 : s === 'DEGRADED' ? 1 : 2);
      return rank(a.report.computedStatus) - rank(b.report.computedStatus);
    });
  }
}
