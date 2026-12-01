import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ApiTimeoutError, ValidationError } from '@/domain/errors';
import { IncidentEvaluator } from '@/services/IncidentEvaluator';
import { SportBkiConnector } from '@/services/SportBkiConnector';
import { useOperationsStore } from '@/stores/operationsStore';

describe('SportBkiConnector & Store Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates and normalizes backend URLs strictly', () => {
    const connector = new SportBkiConnector();

    expect(connector.normalizeBaseUrl('http://localhost:4000/')).toBe('http://localhost:4000');
    expect(connector.normalizeBaseUrl('https://api.sportbki.vn///')).toBe('https://api.sportbki.vn');
    expect(() => connector.normalizeBaseUrl('')).toThrow(ValidationError);
    expect(() => connector.normalizeBaseUrl('not-a-url')).toThrow(ValidationError);
    expect(() => connector.normalizeBaseUrl('http://public-insecure.example.com')).toThrow(
      ValidationError,
    );
  });

  it('maps /health, /venues, and /sports responses into OpsPulse live service nodes', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            status: 'UP',
            database: 'CONNECTED',
            redis: 'CONNECTED',
            currency: 'VND',
            timezone: 'Asia/Ho_Chi_Minh',
            docs: 'http://localhost:4000/docs',
            timestamp: '2026-12-01T08:30:00.000Z',
          }),
        };
      }
      if (url.endsWith('/api/customer/v1/venues')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            venues: [
              {
                id: 'v-1',
                name: 'Sân BKI Mỹ Đình',
                address: 'Số 1 Châu Văn Liêm, Từ Liêm',
                tenant_name: 'BKI Sports',
                court_count: 6,
                min_price: 120000,
                max_price: 350000,
                avg_rating: 4.8,
                review_count: 14,
                weather_closure_banner: null,
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          sports: [
            {
              id: 's-1',
              code: 'badminton',
              name_i18n: { vi: 'Cầu lông', en: 'Badminton' },
              active_court_count: 6,
            },
          ],
        }),
      };
    });

    vi.stubGlobal('fetch', fetchMock);

    const connector = new SportBkiConnector();
    const snapshot = await connector.fetchSnapshot('http://localhost:4000');

    expect(snapshot.health.status).toBe('UP');
    expect(snapshot.venues).toHaveLength(1);
    expect(snapshot.venues[0].courtCount).toBe(6);
    expect(snapshot.sports[0].nameVi).toBe('Cầu lông');
    expect(snapshot.mappedNodes).toHaveLength(3);
    expect(snapshot.mappedNodes.every((n) => n.source === 'SPORT_BKI_LIVE')).toBe(true);
    expect(snapshot.mappedNodes.every((n) => n.status === 'HEALTHY')).toBe(true);
  });

  it('surfaces CRITICAL potential incidents when sport_bki reports database down (HTTP 500)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return {
          ok: false,
          status: 500,
          json: async () => ({
            status: 'DOWN',
            database: 'ERROR',
            redis: 'CONNECTED',
            error: 'ECONNREFUSED 127.0.0.1:5432',
          }),
        };
      }
      return { ok: false, status: 503, json: async () => ({}) };
    });

    vi.stubGlobal('fetch', fetchMock);

    const connector = new SportBkiConnector();
    const snapshot = await connector.fetchSnapshot('http://localhost:4000');

    const evaluator = new IncidentEvaluator();
    const alerts = evaluator.findPotentialIncidents(snapshot.mappedNodes, []);

    expect(alerts.length).toBeGreaterThanOrEqual(2);
    expect(alerts.some((a) => a.service.id === 'sportbki-postgres-rls')).toBe(true);
    expect(alerts[0].report.recommendedPriority).toBe('P1');
  });

  it('throws ApiTimeoutError when sport_bki backend is unreachable or aborts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')));

    const connector = new SportBkiConnector(500);
    await expect(connector.fetchSnapshot('http://localhost:4000')).rejects.toThrow(ApiTimeoutError);
  });

  it('updates Pinia store on syncSportBki and cleans up cleanly on disconnectSportBki', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/health')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              status: 'UP',
              database: 'CONNECTED',
              redis: 'CONNECTED',
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ venues: [], sports: [] }) };
      }),
    );

    const store = useOperationsStore();
    expect(store.connectionMode).toBe('LOCAL_DEMO');

    await store.syncSportBki('http://localhost:4000');
    expect(store.connectionMode).toBe('SPORT_BKI_LIVE');
    expect(store.services.some((n) => n.id === 'sportbki-api-gateway')).toBe(true);

    store.disconnectSportBki();
    expect(store.connectionMode).toBe('LOCAL_DEMO');
    expect(store.services.some((n) => n.id === 'sportbki-api-gateway')).toBe(false);
  });

  it('keeps LOCAL_DEMO mode and sets error message when backend is offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Failed to fetch')));

    const store = useOperationsStore();
    const result = await store.syncSportBki('http://localhost:4000');

    expect(result).toBeNull();
    expect(store.connectionMode).toBe('LOCAL_DEMO');
    expect(store.sportBkiError).toContain('Không kết nối được tới Sport BKI');
  });
});
