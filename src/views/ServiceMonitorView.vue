<script setup lang="ts">
import { computed, ref } from 'vue';
import { REGION_LABELS } from '@/domain/seedData';
import type { IncidentPriority, RegionCode, ServiceNode, ServiceStatus } from '@/domain/models';
import { useOperationsStore } from '@/stores/operationsStore';
import IncidentFormModal from '@/components/IncidentFormModal.vue';
import MetricStrip from '@/components/MetricStrip.vue';
import StatusBadge from '@/components/StatusBadge.vue';

const store = useOperationsStore();

const regionFilter = ref<'ALL' | RegionCode>('ALL');
const statusFilter = ref<'ALL' | ServiceStatus>('ALL');
const searchQuery = ref('');

const modalOpen = ref(false);
const modalPrefill = ref<{
  serviceId?: string;
  priority?: IncidentPriority;
  title?: string;
  description?: string;
}>({});
const feedbackMessage = ref('');

const evaluatedNodes = computed(() =>
  store.services.map((node) => ({
    node,
    evaluation: store.evaluateServiceNode(node),
  })),
);

const filteredNodes = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  return evaluatedNodes.value.filter(({ node, evaluation }) => {
    if (regionFilter.value !== 'ALL' && node.region !== regionFilter.value) {
      return false;
    }
    if (statusFilter.value !== 'ALL' && evaluation.computedStatus !== statusFilter.value) {
      return false;
    }
    if (
      query &&
      !node.name.toLowerCase().includes(query) &&
      !node.endpoint.toLowerCase().includes(query) &&
      !node.regionLabel.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });
});

function clearFilters(): void {
  regionFilter.value = 'ALL';
  statusFilter.value = 'ALL';
  searchQuery.value = '';
}

function openCreateTicketFromAlert(
  service: ServiceNode,
  priority: IncidentPriority | null,
  reasons: readonly string[],
): void {
  modalPrefill.value = {
    serviceId: service.id,
    priority: priority ?? 'P2',
    title: `Cảnh báo hiệu năng tại ${service.name}`,
    description: reasons.join('; '),
  };
  modalOpen.value = true;
}

function handleCreateTicket(payload: {
  title: string;
  serviceId: string;
  priority: IncidentPriority;
  assignee: string;
  description: string;
}): void {
  const created = store.createIncident(payload);
  modalOpen.value = false;
  feedbackMessage.value = `Đã khởi tạo ticket ${created.id} với hạn SLA ${created.priority}.`;
}

async function handleSyncSportBki(): Promise<void> {
  const result = await store.syncSportBki();
  if (result) {
    feedbackMessage.value = `Đã đồng bộ trực tiếp từ Sport BKI (${result.baseUrl}) — Latency ${result.latencyMs}ms, ${result.venues.length} cụm sân đang phát hành.`;
  }
}

function formatPriceVnd(value: number | null): string {
  if (value === null) {
    return '—';
  }
  return `${value.toLocaleString('vi-VN')} đ`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
</script>

<template>
  <div>
    <MetricStrip
      :total-services="store.operationalSummary.totalServices"
      :unhealthy-services="store.operationalSummary.unhealthyServices"
      :active-incidents-count="store.operationalSummary.activeIncidentsCount"
      :at-risk-or-breached="store.operationalSummary.atRiskOrBreached"
      :rollout-readiness-percent="store.operationalSummary.rolloutReadinessPercent"
    />

    <div v-if="feedbackMessage" class="alert alert-success alert-dismissible fade show mb-3" role="status">
      <i class="bi bi-check-circle-fill me-2" aria-hidden="true"></i>
      <span>{{ feedbackMessage }}</span>
      <button
        type="button"
        class="btn-close"
        aria-label="Đóng thông báo"
        @click="feedbackMessage = ''"
      ></button>
    </div>

    <!-- Live Sport BKI Integration Panel -->
    <section class="ops-panel p-3 mb-4" aria-label="Kết nối Sport BKI Backend">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div>
          <h2 class="h6 fw-bold mb-1">
            <i class="bi bi-plug me-1 text-primary" aria-hidden="true"></i>
            Kết nối Trực tiếp Backend Sport BKI (`sport_bki`)
          </h2>
          <p class="small text-secondary mb-0">
            Kiểm tra sức khỏe API, PostgreSQL 16, Redis 7 (`GET /health`) và đọc danh sách cụm sân công khai (`/api/customer/v1/venues`, `/sports`). Khi chạy tĩnh không có server, hệ thống giữ chế độ mô phỏng cục bộ.
          </p>
        </div>
        <span
          class="ops-status-pill"
          :class="store.sportBkiSnapshot ? 'is-healthy' : 'is-neutral'"
        >
          <i
            class="bi"
            :class="store.sportBkiSnapshot ? 'bi-broadcast' : 'bi-cloud-slash'"
            aria-hidden="true"
          ></i>
          <span>{{ store.sportBkiSnapshot ? 'Live Connected' : 'Offline Fallback' }}</span>
        </span>
      </div>

      <div class="row g-2 align-items-end">
        <div class="col-12 col-md-6">
          <label for="sportbki-url" class="form-label small fw-semibold mb-1">
            URL Sport BKI Backend
          </label>
          <input
            id="sportbki-url"
            v-model="store.sportBkiUrl"
            type="url"
            class="form-control mono-code form-control-sm"
            placeholder="http://localhost:4000"
          />
        </div>
        <div class="col-12 col-md-6 d-flex flex-wrap gap-2">
          <button
            type="button"
            class="btn btn-sm btn-primary btn-touch"
            :disabled="store.sportBkiSyncing"
            @click="handleSyncSportBki"
          >
            <i class="bi bi-arrow-repeat me-1" aria-hidden="true"></i>
            {{ store.sportBkiSyncing ? 'Đang kết nối...' : 'Kết nối & Kiểm tra Sport BKI' }}
          </button>
          <button
            v-if="store.sportBkiSnapshot"
            type="button"
            class="btn btn-sm btn-outline-secondary btn-touch"
            @click="store.disconnectSportBki()"
          >
            Ngắt kết nối
          </button>
          <a
            v-if="store.sportBkiSnapshot?.health.docs"
            :href="store.sportBkiSnapshot.health.docs"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-sm btn-outline-primary btn-touch d-inline-flex align-items-center"
          >
            <i class="bi bi-box-arrow-up-right me-1" aria-hidden="true"></i>
            Mở Swagger Docs
          </a>
        </div>
      </div>

      <div v-if="store.sportBkiError" class="alert alert-warning py-2 mt-2 mb-0 small" role="alert">
        <i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>
        <span>{{ store.sportBkiError }} — Đang duy trì dữ liệu mô phỏng cục bộ.</span>
      </div>

      <div v-if="store.sportBkiSnapshot" class="mt-3 pt-3 border-top">
        <div class="d-flex flex-wrap gap-3 small mb-2 tabular-nums">
          <span>
            <strong>API:</strong> {{ store.sportBkiSnapshot.health.status }} ({{ store.sportBkiSnapshot.latencyMs }}ms)
          </span>
          <span><strong>PostgreSQL:</strong> {{ store.sportBkiSnapshot.health.database }}</span>
          <span><strong>Redis:</strong> {{ store.sportBkiSnapshot.health.redis }}</span>
          <span><strong>Cụm sân phát hành:</strong> {{ store.sportBkiSnapshot.venues.length }}</span>
          <span><strong>Môn thể thao:</strong> {{ store.sportBkiSnapshot.sports.length }}</span>
        </div>

        <div v-if="store.sportBkiSnapshot.venues.length > 0" class="table-responsive">
          <table class="table table-sm align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th scope="col">Cụm sân (`sport_bki`)</th>
                <th scope="col">Đơn vị / Địa chỉ</th>
                <th scope="col" class="text-end">Số sân</th>
                <th scope="col" class="text-end">Khung giá</th>
                <th scope="col">Cảnh báo thời tiết / Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="venue in store.sportBkiSnapshot.venues" :key="venue.id">
                <td class="fw-semibold small">{{ venue.name }}</td>
                <td class="small text-secondary">{{ venue.tenantName }} · {{ venue.address }}</td>
                <td class="text-end tabular-nums small">{{ venue.courtCount }}</td>
                <td class="text-end tabular-nums small">
                  {{ formatPriceVnd(venue.minPrice) }} – {{ formatPriceVnd(venue.maxPrice) }}
                </td>
                <td class="small">
                  <span v-if="venue.weatherClosureBanner" class="ops-status-pill is-degraded">
                    {{ venue.weatherClosureBanner }}
                  </span>
                  <span v-else class="text-secondary">Hoạt động bình thường</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Potential incidents surfaced proactively by IncidentEvaluator -->
    <section
      v-if="store.potentialIncidents.length > 0"
      class="ops-panel p-3 mb-4 border-warning"
      aria-label="Cảnh báo sự cố tiềm ẩn"
    >
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h2 class="h6 fw-bold mb-0 text-warning-emphasis">
          <i class="bi bi-shield-exclamation me-1" aria-hidden="true"></i>
          Phát hiện {{ store.potentialIncidents.length }} sự cố tiềm ẩn chưa có Ticket xử lý
        </h2>
        <span class="small text-secondary">Đánh giá tự động theo ngưỡng độ trễ, tỷ lệ lỗi và uptime</span>
      </div>

      <div class="list-group list-group-flush">
        <div
          v-for="alert in store.potentialIncidents"
          :key="alert.service.id"
          class="list-group-item px-0 d-flex flex-wrap justify-content-between align-items-center gap-2"
        >
          <div>
            <div class="fw-semibold">
              {{ alert.service.name }}
              <span class="small text-secondary fw-normal">({{ alert.service.regionLabel }})</span>
            </div>
            <div class="small text-secondary">{{ alert.report.reasons.join(' · ') }}</div>
          </div>
          <button
            type="button"
            class="btn btn-sm btn-warning fw-semibold btn-touch"
            @click="
              openCreateTicketFromAlert(
                alert.service,
                alert.report.recommendedPriority,
                alert.report.reasons,
              )
            "
          >
            <i class="bi bi-plus-circle me-1" aria-hidden="true"></i>
            Mở Ticket {{ alert.report.recommendedPriority }}
          </button>
        </div>
      </div>
    </section>

    <!-- Filters & Service Health Table -->
    <section class="ops-panel p-3">
      <div class="row g-2 align-items-end mb-3">
        <div class="col-12 col-md-4">
          <label for="monitor-search" class="form-label small fw-semibold mb-1">Tìm dịch vụ hoặc endpoint</label>
          <input
            id="monitor-search"
            v-model="searchQuery"
            type="search"
            class="form-control"
            placeholder="Nhập tên dịch vụ, /api/v1/..."
          />
        </div>
        <div class="col-6 col-md-3">
          <label for="monitor-region" class="form-label small fw-semibold mb-1">Địa bàn</label>
          <select id="monitor-region" v-model="regionFilter" class="form-select">
            <option value="ALL">Tất cả địa bàn</option>
            <option v-for="(label, code) in REGION_LABELS" :key="code" :value="code">
              {{ label }}
            </option>
          </select>
        </div>
        <div class="col-6 col-md-3">
          <label for="monitor-status" class="form-label small fw-semibold mb-1">Trạng thái</label>
          <select id="monitor-status" v-model="statusFilter" class="form-select">
            <option value="ALL">Tất cả trạng thái</option>
            <option value="HEALTHY">Ổn định</option>
            <option value="DEGRADED">Suy giảm</option>
            <option value="CRITICAL">Nghiêm trọng</option>
          </select>
        </div>
        <div class="col-12 col-md-2 d-grid">
          <button type="button" class="btn btn-outline-secondary btn-touch" @click="clearFilters">
            Đặt lại lọc
          </button>
        </div>
      </div>

      <div v-if="filteredNodes.length === 0" class="text-center py-5 text-secondary">
        <i class="bi bi-search fs-2 d-block mb-2" aria-hidden="true"></i>
        <p class="mb-2">Không có dịch vụ nào khớp điều kiện lọc hiện tại.</p>
        <button type="button" class="btn btn-sm btn-outline-primary" @click="clearFilters">
          Hiển thị lại toàn bộ dịch vụ
        </button>
      </div>

      <div v-else class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Dịch vụ / Endpoint</th>
              <th scope="col">Địa bàn</th>
              <th scope="col" class="text-end">Uptime</th>
              <th scope="col" class="text-end">Độ trễ</th>
              <th scope="col" class="text-end">Tỷ lệ lỗi</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Kiểm tra</th>
              <th scope="col" class="text-end">Mô phỏng / Xử lý</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ node, evaluation } in filteredNodes" :key="node.id">
              <td>
                <div class="d-flex flex-wrap align-items-center gap-2">
                  <span class="fw-semibold">{{ node.name }}</span>
                  <span
                    v-if="node.source === 'SPORT_BKI_LIVE'"
                    class="badge text-bg-primary"
                  >
                    LIVE
                  </span>
                </div>
                <div class="mono-code small text-secondary">
                  {{ node.endpoint }} · v{{ node.version }}
                </div>
              </td>
              <td class="small">{{ node.regionLabel }}</td>
              <td class="text-end tabular-nums fw-medium">{{ node.uptimePercent.toFixed(2) }}%</td>
              <td
                class="text-end tabular-nums fw-semibold"
                :class="
                  node.latencyMs >= 1000
                    ? 'text-danger'
                    : node.latencyMs >= 350
                      ? 'text-warning'
                      : 'text-body'
                "
              >
                {{ node.latencyMs }} ms
              </td>
              <td
                class="text-end tabular-nums fw-medium"
                :class="node.errorRatePercent >= 1 ? 'text-danger' : 'text-body'"
              >
                {{ node.errorRatePercent.toFixed(2) }}%
              </td>
              <td>
                <StatusBadge :variant="evaluation.computedStatus" />
              </td>
              <td class="small tabular-nums text-secondary">
                {{ formatTime(node.lastCheckedAt) }}
              </td>
              <td class="text-end">
                <div class="d-inline-flex gap-1">
                  <button
                    v-if="evaluation.computedStatus === 'HEALTHY'"
                    type="button"
                    class="btn btn-sm btn-outline-danger"
                    @click="store.simulateLatencySpike(node.id)"
                  >
                    Giả lập nghẽn
                  </button>
                  <button
                    v-else
                    type="button"
                    class="btn btn-sm btn-outline-success"
                    @click="store.restoreServiceHealth(node.id)"
                  >
                    Khôi phục
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    @click="
                      openCreateTicketFromAlert(
                        node,
                        evaluation.recommendedPriority,
                        evaluation.reasons.length > 0
                          ? evaluation.reasons
                          : ['Theo dõi chủ động dịch vụ theo yêu cầu vận hành.'],
                      )
                    "
                  >
                    Ticket
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <IncidentFormModal
      :is-open="modalOpen"
      :services="store.services"
      :initial-service-id="modalPrefill.serviceId"
      :initial-priority="modalPrefill.priority"
      :initial-title="modalPrefill.title"
      :initial-description="modalPrefill.description"
      @close="modalOpen = false"
      @submit="handleCreateTicket"
    />
  </div>
</template>
