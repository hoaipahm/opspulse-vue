import { describe, expect, it } from 'vitest';
import { ValidationError } from '@/domain/errors';
import type { IncidentTicket } from '@/domain/models';
import { SlaCalculator } from '@/services/SlaCalculator';

describe('SlaCalculator', () => {
  const calculator = new SlaCalculator();

  it('computes P1 (30m), P2 (120m), and P3 (480m) deadlines accurately', () => {
    const created = '2026-12-01T08:00:00.000Z';
    expect(calculator.computeDeadlineIso(created, 'P1')).toBe('2026-12-01T08:30:00.000Z');
    expect(calculator.computeDeadlineIso(created, 'P2')).toBe('2026-12-01T10:00:00.000Z');
    expect(calculator.computeDeadlineIso(created, 'P3')).toBe('2026-12-01T16:00:00.000Z');
  });

  it('distinguishes ON_TRACK, AT_RISK, BREACHED, and MET states at boundaries', () => {
    const baseTime = Date.parse('2026-12-01T08:00:00.000Z');
    const createdAt = '2026-12-01T08:00:00.000Z';
    const slaDeadline = '2026-12-01T08:30:00.000Z';

    const onTrack = calculator.evaluate(
      { priority: 'P1', status: 'OPEN', createdAt, slaDeadline },
      baseTime + 10 * 60_000,
    );
    expect(onTrack.state).toBe('ON_TRACK');
    expect(onTrack.remainingMinutes).toBe(20);

    // 25% of 30m = 7.5m -> <= 8m triggers AT_RISK
    const atRisk = calculator.evaluate(
      { priority: 'P1', status: 'IN_PROGRESS', createdAt, slaDeadline },
      baseTime + 23 * 60_000,
    );
    expect(atRisk.state).toBe('AT_RISK');
    expect(atRisk.remainingMinutes).toBe(7);

    // Exact deadline -> BREACHED
    const breached = calculator.evaluate(
      { priority: 'P1', status: 'OPEN', createdAt, slaDeadline },
      baseTime + 30 * 60_000,
    );
    expect(breached.state).toBe('BREACHED');
    expect(calculator.formatRemaining(breached.remainingMinutes)).toBe('Vừa quá hạn');

    // Resolved ticket -> MET regardless of clock
    const met = calculator.evaluate(
      { priority: 'P1', status: 'RESOLVED', createdAt, slaDeadline },
      baseTime + 90 * 60_000,
    );
    expect(met.state).toBe('MET');
  });

  it('sorts tickets by urgency: BREACHED -> AT_RISK -> ON_TRACK -> MET', () => {
    const now = Date.parse('2026-12-01T09:00:00.000Z');
    const makeTicket = (
      id: string,
      status: IncidentTicket['status'],
      createdOffsetMin: number,
      deadlineOffsetMin: number,
    ): IncidentTicket => ({
      id,
      title: id,
      serviceId: 'svc-1',
      serviceName: 'Service',
      region: 'HN-DD',
      priority: 'P1',
      status,
      assignee: 'Hoai',
      createdAt: new Date(now + createdOffsetMin * 60_000).toISOString(),
      slaDeadline: new Date(now + deadlineOffsetMin * 60_000).toISOString(),
      description: 'Sample description',
    });

    const sorted = calculator.sortByUrgency(
      [
        makeTicket('met', 'RESOLVED', -40, -10),
        makeTicket('ontrack', 'OPEN', -5, 25),
        makeTicket('breached', 'OPEN', -45, -15),
        makeTicket('atrisk', 'IN_PROGRESS', -25, 5),
      ],
      now,
    );

    expect(sorted.map((t) => t.id)).toEqual(['breached', 'atrisk', 'ontrack', 'met']);
  });

  it('throws ValidationError on invalid timestamps or invalid threshold ratio', () => {
    expect(() => new SlaCalculator(undefined, 1)).toThrow(ValidationError);
    expect(() => calculator.computeDeadlineIso('not-a-date', 'P1')).toThrow(ValidationError);
  });
});
