import { ValidationError } from '@/domain/errors';
import type { IncidentPriority, IncidentTicket, SlaBreachState } from '@/domain/models';

export interface SlaEvaluation {
  readonly targetMinutes: number;
  readonly remainingMinutes: number;
  readonly elapsedPercent: number;
  readonly state: SlaBreachState;
}

const DEFAULT_SLA_TARGET_MINUTES: Record<IncidentPriority, number> = {
  P1: 30,
  P2: 120,
  P3: 480,
};

/**
 * OOP SLA policy calculator for computing incident deadlines, remaining budgets,
 * risk states, and urgency ordering.
 */
export class SlaCalculator {
  private readonly policyMinutes: Record<IncidentPriority, number>;
  private readonly atRiskThresholdRatio: number;

  constructor(
    policyMinutes: Record<IncidentPriority, number> = DEFAULT_SLA_TARGET_MINUTES,
    atRiskThresholdRatio = 0.25,
  ) {
    if (atRiskThresholdRatio <= 0 || atRiskThresholdRatio >= 1) {
      throw new ValidationError('atRiskThresholdRatio must be strictly between 0 and 1.');
    }
    this.policyMinutes = { ...policyMinutes };
    this.atRiskThresholdRatio = atRiskThresholdRatio;
  }

  public getTargetMinutes(priority: IncidentPriority): number {
    return this.policyMinutes[priority];
  }

  public computeDeadlineIso(createdAtIso: string, priority: IncidentPriority): string {
    const createdMs = Date.parse(createdAtIso);
    if (Number.isNaN(createdMs)) {
      throw new ValidationError('Invalid createdAt ISO timestamp.', { createdAtIso });
    }
    const deadlineMs = createdMs + this.policyMinutes[priority] * 60_000;
    return new Date(deadlineMs).toISOString();
  }

  public evaluate(
    ticket: Pick<IncidentTicket, 'priority' | 'status' | 'createdAt' | 'slaDeadline'>,
    nowMs = Date.now(),
  ): SlaEvaluation {
    const createdMs = Date.parse(ticket.createdAt);
    const deadlineMs = Date.parse(ticket.slaDeadline);
    if (Number.isNaN(createdMs) || Number.isNaN(deadlineMs)) {
      throw new ValidationError('Invalid ticket timestamps for SLA evaluation.');
    }

    const totalMs = Math.max(deadlineMs - createdMs, this.policyMinutes[ticket.priority] * 60_000);
    const targetMinutes = Math.round(totalMs / 60_000);
    const remainingMinutes = Math.round((deadlineMs - nowMs) / 60_000);

    if (ticket.status === 'RESOLVED') {
      return {
        targetMinutes,
        remainingMinutes: Math.max(remainingMinutes, 0),
        elapsedPercent: 100,
        state: 'MET',
      };
    }

    const rawElapsed = ((nowMs - createdMs) / totalMs) * 100;
    const elapsedPercent = Math.min(100, Math.max(0, Math.round(rawElapsed)));

    let state: SlaBreachState = 'ON_TRACK';
    if (remainingMinutes <= 0) {
      state = 'BREACHED';
    } else if (remainingMinutes <= Math.ceil(targetMinutes * this.atRiskThresholdRatio)) {
      state = 'AT_RISK';
    }

    return {
      targetMinutes,
      remainingMinutes,
      elapsedPercent,
      state,
    };
  }

  public formatRemaining(remainingMinutes: number): string {
    if (remainingMinutes <= 0) {
      const overdue = Math.abs(remainingMinutes);
      return overdue === 0 ? 'Vừa quá hạn' : `Quá hạn ${overdue} phút`;
    }
    if (remainingMinutes < 60) {
      return `Còn ${remainingMinutes} phút`;
    }
    const hours = Math.floor(remainingMinutes / 60);
    const mins = remainingMinutes % 60;
    return mins === 0 ? `Còn ${hours} giờ` : `Còn ${hours}g ${mins}p`;
  }

  public sortByUrgency(tickets: IncidentTicket[], nowMs = Date.now()): IncidentTicket[] {
    const rankOrder: Record<SlaBreachState, number> = {
      BREACHED: 0,
      AT_RISK: 1,
      ON_TRACK: 2,
      MET: 3,
    };

    return [...tickets].sort((a, b) => {
      const evalA = this.evaluate(a, nowMs);
      const evalB = this.evaluate(b, nowMs);
      const stateDiff = rankOrder[evalA.state] - rankOrder[evalB.state];
      if (stateDiff !== 0) {
        return stateDiff;
      }
      return evalA.remainingMinutes - evalB.remainingMinutes;
    });
  }
}
