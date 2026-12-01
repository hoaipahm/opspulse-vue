import { ApiTimeoutError, ValidationError } from '@/domain/errors';
import type {
  ServiceNode,
  SportBkiHealthPayload,
  SportBkiSportSummary,
  SportBkiSyncSnapshot,
  SportBkiVenueSummary,
} from '@/domain/models';
import { REGION_LABELS } from '@/domain/seedData';

interface RawVenueRow {
  id?: unknown;
  name?: unknown;
  address?: unknown;
  district?: unknown;
  city?: unknown;
  tenant_name?: unknown;
  court_count?: unknown;
  min_price?: unknown;
  max_price?: unknown;
  avg_rating?: unknown;
  review_count?: unknown;
  weather_closure_banner?: unknown;
}

interface RawSportRow {
  id?: unknown;
  code?: unknown;
  name_i18n?: { vi?: unknown; en?: unknown } | unknown;
  active_court_count?: unknown;
}

/**
 * OOP REST connector integrating OpsPulse with the companion `sport_bki` Express backend.
 * Reads `/health`, `/api/customer/v1/venues`, and `/api/customer/v1/sports` and maps them
 * into OpsPulse `ServiceNode` telemetry entries.
 */
export class SportBkiConnector {
  private readonly defaultTimeoutMs: number;

  constructor(defaultTimeoutMs = 4500) {
    if (defaultTimeoutMs <= 0) {
      throw new ValidationError('defaultTimeoutMs must be positive.');
    }
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  public normalizeBaseUrl(rawUrl: string): string {
    const trimmed = rawUrl.trim().replace(/\/+$/, '');
    if (!trimmed) {
      throw new ValidationError('Vui lòng nhập URL backend của Sport BKI.');
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new ValidationError('URL backend Sport BKI không hợp lệ.');
    }
    const isLocalHost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalHost)) {
      throw new ValidationError('URL kết nối chỉ hỗ trợ HTTPS hoặc http://localhost / 127.0.0.1.');
    }
    return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname);
  }

  public async fetchSnapshot(rawBaseUrl: string): Promise<SportBkiSyncSnapshot> {
    const baseUrl = this.normalizeBaseUrl(rawBaseUrl);
    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const health = await this.fetchJson<SportBkiHealthPayload>(`${baseUrl}/health`, 'health');
    const elapsedMs = Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs),
    );

    const [venuesRes, sportsRes] = await Promise.all([
      this.fetchJsonOptional<{ venues?: RawVenueRow[] }>(
        `${baseUrl}/api/customer/v1/venues`,
      ),
      this.fetchJsonOptional<{ sports?: RawSportRow[] }>(
        `${baseUrl}/api/customer/v1/sports`,
      ),
    ]);

    const venues = (venuesRes?.venues ?? []).map((row) => this.mapVenue(row));
    const sports = (sportsRes?.sports ?? []).map((row) => this.mapSport(row));
    const syncedAt = health.timestamp ?? new Date().toISOString();

    const mappedNodes = this.buildMappedNodes(health, elapsedMs, venues, syncedAt);

    return {
      baseUrl,
      syncedAt,
      latencyMs: elapsedMs,
      health,
      venues,
      sports,
      mappedNodes,
    };
  }

  private buildMappedNodes(
    health: SportBkiHealthPayload,
    latencyMs: number,
    venues: readonly SportBkiVenueSummary[],
    syncedAt: string,
  ): ServiceNode[] {
    const apiUp = health.status === 'UP';
    const dbConnected = health.database === 'CONNECTED';
    const redisConnected = health.redis === 'CONNECTED';
    const totalCourts = venues.reduce((sum, item) => sum + item.courtCount, 0);

    return [
      {
        id: 'sportbki-api-gateway',
        name: `Sport BKI — Express API (${venues.length} cụm sân / ${totalCourts} sân)`,
        region: 'HN-DD',
        regionLabel: REGION_LABELS['HN-DD'],
        endpoint: '/health',
        uptimePercent: apiUp ? 99.95 : 95.0,
        latencyMs,
        errorRatePercent: apiUp ? 0.05 : 8.5,
        status: apiUp ? (latencyMs >= 350 ? 'DEGRADED' : 'HEALTHY') : 'CRITICAL',
        lastCheckedAt: syncedAt,
        version: 'sport_bki-v1',
        source: 'SPORT_BKI_LIVE',
      },
      {
        id: 'sportbki-postgres-rls',
        name: 'Sport BKI — PostgreSQL 16 (GiST Exclusion + FORCE RLS)',
        region: 'HN-CG',
        regionLabel: REGION_LABELS['HN-CG'],
        endpoint: '/health (SELECT 1)',
        uptimePercent: dbConnected ? 99.98 : 90.0,
        latencyMs: dbConnected ? Math.max(4, Math.round(latencyMs * 0.45)) : 1200,
        errorRatePercent: dbConnected ? 0.0 : 12.0,
        status: dbConnected ? 'HEALTHY' : 'CRITICAL',
        lastCheckedAt: syncedAt,
        version: 'pg-16',
        source: 'SPORT_BKI_LIVE',
      },
      {
        id: 'sportbki-redis-locks',
        name: 'Sport BKI — Redis 7 (Rate Limit & Hold Locks)',
        region: 'HN-TL',
        regionLabel: REGION_LABELS['HN-TL'],
        endpoint: '/health (PING)',
        uptimePercent: redisConnected ? 99.97 : 97.8,
        latencyMs: redisConnected ? Math.max(2, Math.round(latencyMs * 0.2)) : 520,
        errorRatePercent: redisConnected ? 0.0 : 3.2,
        status: redisConnected ? 'HEALTHY' : 'DEGRADED',
        lastCheckedAt: syncedAt,
        version: 'redis-7',
        source: 'SPORT_BKI_LIVE',
      },
    ];
  }

  private mapVenue(row: RawVenueRow): SportBkiVenueSummary {
    return {
      id: String(row.id ?? ''),
      name: String(row.name ?? 'Sân chưa đặt tên'),
      address: String(row.address ?? ''),
      district: typeof row.district === 'string' ? row.district : null,
      city: typeof row.city === 'string' ? row.city : null,
      tenantName: String(row.tenant_name ?? 'Sport BKI Tenant'),
      courtCount: Number(row.court_count ?? 0) || 0,
      minPrice: row.min_price != null ? Number(row.min_price) : null,
      maxPrice: row.max_price != null ? Number(row.max_price) : null,
      avgRating: row.avg_rating != null ? Number(row.avg_rating) : null,
      reviewCount: Number(row.review_count ?? 0) || 0,
      weatherClosureBanner:
        typeof row.weather_closure_banner === 'string' && row.weather_closure_banner.trim()
          ? row.weather_closure_banner
          : null,
    };
  }

  private mapSport(row: RawSportRow): SportBkiSportSummary {
    const i18n =
      typeof row.name_i18n === 'object' && row.name_i18n !== null
        ? (row.name_i18n as { vi?: unknown; en?: unknown })
        : {};
    return {
      id: String(row.id ?? ''),
      code: String(row.code ?? ''),
      nameVi: String(i18n.vi ?? i18n.en ?? row.code ?? ''),
      activeCourtCount: Number(row.active_court_count ?? 0) || 0,
    };
  }

  private async fetchJson<T>(url: string, label: string): Promise<T> {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), this.defaultTimeoutMs);
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) {
        if (label === 'health' && response.status === 500) {
          const downBody = (await response.json().catch(() => null)) as SportBkiHealthPayload | null;
          if (downBody && typeof downBody.status === 'string') {
            return {
              status: 'DOWN',
              database: downBody.database ?? 'ERROR',
              redis: downBody.redis ?? 'ERROR',
              error: downBody.error,
            } as T;
          }
        }
        throw new ApiTimeoutError(`Sport BKI trả về HTTP ${response.status} tại ${label}.`, {
          status: response.status,
        });
      }
      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiTimeoutError(`Quá thời gian chờ (${this.defaultTimeoutMs}ms) khi gọi Sport BKI.`);
      }
      if (error instanceof ApiTimeoutError) {
        throw error;
      }
      throw new ApiTimeoutError(
        'Không kết nối được tới Sport BKI Backend (kiểm tra server có đang chạy ở URL đã nhập).',
      );
    } finally {
      globalThis.clearTimeout(timer);
    }
  }

  private async fetchJsonOptional<T>(url: string): Promise<T | null> {
    try {
      return await this.fetchJson<T>(url, 'optional');
    } catch {
      return null;
    }
  }
}
