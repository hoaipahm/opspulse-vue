import { describe, expect, it } from 'vitest';
import { ValidationError } from '@/domain/errors';
import type { IncidentTicket, ServiceNode } from '@/domain/models';
import { IncidentEvaluator } from '@/services/IncidentEvaluator';

function createNode(overrides: Partial<ServiceNode> = {}): ServiceNode {
  return {
    id: 'svc-test',
    name: 'Test Service',
    region: 'HN-DD',
    regionLabel: 'Hà Nội — Đống Đa',
    endpoint: '/api/v1/test',
    uptimePercent: 99.95,
    latencyMs: 85,
    errorRatePercent: 0.1,
    status: 'HEALTHY',
    lastCheckedAt: '2026-12-01T08:00:00.000Z',
    version: '1.0.0',
    ...overrides,
  };
}

describe('IncidentEvaluator', () => {
  const evaluator = new IncidentEvaluator();

  it('evaluates HEALTHY, DEGRADED, and CRITICAL nodes across metric boundaries', () => {
    expect(evaluator.evaluateNode(createNode({ latencyMs: 349 })).computedStatus).toBe('HEALTHY');

    const degraded = evaluator.evaluateNode(createNode({ latencyMs: 350 }));
    expect(degraded.computedStatus).toBe('DEGRADED');
    expect(degraded.recommendedPriority).toBe('P2');

    const critical = evaluator.evaluateNode(createNode({ latencyMs: 1000, errorRatePercent: 4.5 }));
    expect(critical.computedStatus).toBe('CRITICAL');
    expect(critical.recommendedPriority).toBe('P1');
    expect(critical.reasons.length).toBe(2);
  });

  it('surfaces unhealthy nodes without active tickets, even if a resolved ticket exists', () => {
    const nodes = [
      createNode({ id: 'svc-healthy', latencyMs: 50 }),
      createNode({ id: 'svc-covered', latencyMs: 1200, errorRatePercent: 5 }),
      createNode({ id: 'svc-resolved-only', latencyMs: 550 }),
    ];

    const tickets: IncidentTicket[] = [
      {
        id: 'INC-1',
        title: 'Active incident',
        serviceId: 'svc-covered',
        serviceName: 'Covered',
        region: 'HN-DD',
        priority: 'P1',
        status: 'IN_PROGRESS',
        assignee: 'Hoai',
        createdAt: '2026-12-01T08:00:00.000Z',
        slaDeadline: '2026-12-01T08:30:00.000Z',
        description: 'Already tracked',
      },
      {
        id: 'INC-2',
        title: 'Old resolved incident',
        serviceId: 'svc-resolved-only',
        serviceName: 'Resolved Only',
        region: 'HN-DD',
        priority: 'P2',
        status: 'RESOLVED',
        assignee: 'Hoai',
        createdAt: '2026-12-01T06:00:00.000Z',
        slaDeadline: '2026-12-01T08:00:00.000Z',
        description: 'Previously fixed',
      },
    ];

    const alerts = evaluator.findPotentialIncidents(nodes, tickets);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].service.id).toBe('svc-resolved-only');
  });

  it('rejects invalid threshold configuration', () => {
    expect(
      () =>
        new IncidentEvaluator({
          degradedLatencyMs: 1200,
          criticalLatencyMs: 500,
          degradedErrorRatePercent: 1,
          criticalErrorRatePercent: 4,
          minHealthyUptimePercent: 99,
        }),
    ).toThrow(ValidationError);
  });
});
