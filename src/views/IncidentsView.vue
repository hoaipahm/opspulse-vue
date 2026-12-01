<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { IncidentPriority, IncidentStatus, IncidentTicket } from '@/domain/models';
import { useOperationsStore } from '@/stores/operationsStore';
import IncidentDetailDrawer from '@/components/IncidentDetailDrawer.vue';
import IncidentFormModal from '@/components/IncidentFormModal.vue';
import StatusBadge from '@/components/StatusBadge.vue';

const router = useRouter();
const store = useOperationsStore();

const statusFilter = ref<'ALL' | IncidentStatus>('ALL');
const priorityFilter = ref<'ALL' | IncidentPriority>('ALL');
const searchQuery = ref('');

const createModalOpen = ref(false);
const selectedTicketId = ref<string | null>(null);
const bannerMessage = ref('');

const filteredIncidents = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  return store.sortedIncidents.filter((ticket) => {
    if (statusFilter.value !== 'ALL' && ticket.status !== statusFilter.value) {
      return false;
    }
    if (priorityFilter.value !== 'ALL' && ticket.priority !== priorityFilter.value) {
      return false;
    }
    if (
      query &&
      !ticket.id.toLowerCase().includes(query) &&
      !ticket.title.toLowerCase().includes(query) &&
      !ticket.assignee.toLowerCase().includes(query) &&
      !ticket.serviceName.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });
});

const selectedTicket = computed<IncidentTicket | null>(
  () => store.incidents.find((item) => item.id === selectedTicketId.value) ?? null,
);

const selectedSla = computed(() =>
  selectedTicket.value ? store.slaEvaluationsById[selectedTicket.value.id] ?? null : null,
);

function handleCreateTicket(payload: {
  title: string;
  serviceId: string;
  priority: IncidentPriority;
  assignee: string;
  description: string;
}): void {
  const created = store.createIncident(payload);
  createModalOpen.value = false;
  selectedTicketId.value = created.id;
  bannerMessage.value = `Đã tạo sự cố ${created.id} và kích hoạt bộ đếm SLA.`;
}

function handleStatusUpdate(payload: { id: string; status: IncidentStatus }): void {
  store.updateIncidentStatus(payload.id, payload.status);
  bannerMessage.value = `Đã cập nhật trạng thái ticket ${payload.id}.`;
}

function handleOpenAiTriage(ticket: IncidentTicket): void {
  selectedTicketId.value = null;
  void router.push({ path: '/ai-triage', query: { incidentId: ticket.id } });
}

function handleExportCsv(): void {
  const csvContent = store.exportIncidentsCsv(filteredIncidents.value);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `opspulse-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
  bannerMessage.value = `Đã xuất ${filteredIncidents.value.length} bản ghi ra CSV (đã bật lớp chống Formula Injection).`;
}

function clearFilters(): void {
  statusFilter.value = 'ALL';
  priorityFilter.value = 'ALL';
  searchQuery.value = '';
}
</script>

<template>
  <div>
    <div v-if="bannerMessage" class="alert alert-success alert-dismissible fade show mb-3" role="status">
      <i class="bi bi-check-circle-fill me-2" aria-hidden="true"></i>
      <span>{{ bannerMessage }}</span>
      <button
        type="button"
        class="btn-close"
        aria-label="Đóng thông báo"
        @click="bannerMessage = ''"
      ></button>
    </div>

    <section class="ops-panel p-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 class="h5 fw-bold mb-1">Danh sách Ticket Sự cố &amp; Theo dõi SLA</h2>
          <p class="small text-secondary mb-0">
            Sắp xếp ưu tiên theo mức độ vi phạm/sắp chạm ngưỡng SLA; hỗ trợ xuất CSV chống Formula Injection.
          </p>
        </div>

        <div class="d-flex flex-wrap gap-2">
          <button
            type="button"
            class="btn btn-outline-secondary btn-touch"
            :disabled="filteredIncidents.length === 0"
            @click="handleExportCsv"
          >
            <i class="bi bi-file-earmark-spreadsheet me-1" aria-hidden="true"></i>
            Xuất CSV An toàn
          </button>
          <button
            type="button"
            class="btn btn-primary btn-touch"
            @click="createModalOpen = true"
          >
            <i class="bi bi-plus-circle me-1" aria-hidden="true"></i>
            Tạo Ticket Mới
          </button>
        </div>
      </div>

      <div class="row g-2 align-items-end mb-3">
        <div class="col-12 col-md-5">
          <label for="inc-search" class="form-label small fw-semibold mb-1">Tìm kiếm ticket</label>
          <input
            id="inc-search"
            v-model="searchQuery"
            type="search"
            class="form-control"
            placeholder="Mã INC-, tiêu đề, dịch vụ hoặc kỹ sư..."
          />
        </div>
        <div class="col-6 col-md-3">
          <label for="inc-status-filter" class="form-label small fw-semibold mb-1">Trạng thái</label>
          <select id="inc-status-filter" v-model="statusFilter" class="form-select">
            <option value="ALL">Tất cả</option>
            <option value="OPEN">Chờ tiếp nhận</option>
            <option value="IN_PROGRESS">Đang xử lý</option>
            <option value="RESOLVED">Đã khắc phục</option>
          </select>
        </div>
        <div class="col-6 col-md-2">
          <label for="inc-priority-filter" class="form-label small fw-semibold mb-1">Mức độ</label>
          <select id="inc-priority-filter" v-model="priorityFilter" class="form-select">
            <option value="ALL">Tất cả</option>
            <option value="P1">P1</option>
            <option value="P2">P2</option>
            <option value="P3">P3</option>
          </select>
        </div>
        <div class="col-12 col-md-2 d-grid">
          <button type="button" class="btn btn-outline-secondary btn-touch" @click="clearFilters">
            Đặt lại lọc
          </button>
        </div>
      </div>

      <div v-if="filteredIncidents.length === 0" class="text-center py-5 text-secondary">
        <i class="bi bi-inbox fs-2 d-block mb-2" aria-hidden="true"></i>
        <p class="mb-2">Không tìm thấy ticket nào khớp bộ lọc.</p>
        <button type="button" class="btn btn-sm btn-outline-primary" @click="clearFilters">
          Xóa bộ lọc
        </button>
      </div>

      <div v-else class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Mã</th>
              <th scope="col">Sự cố &amp; Dịch vụ</th>
              <th scope="col">Mức độ</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">SLA còn lại</th>
              <th scope="col">Phụ trách</th>
              <th scope="col">AI Report</th>
              <th scope="col" class="text-end">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ticket in filteredIncidents" :key="ticket.id">
              <td class="mono-code small fw-semibold text-nowrap">{{ ticket.id }}</td>
              <td>
                <div class="fw-semibold">{{ ticket.title }}</div>
                <div class="small text-secondary">{{ ticket.serviceName }} ({{ ticket.region }})</div>
              </td>
              <td>
                <StatusBadge :variant="ticket.priority" />
              </td>
              <td>
                <StatusBadge :variant="ticket.status" />
              </td>
              <td>
                <div class="d-flex flex-column gap-1">
                  <StatusBadge :variant="store.slaEvaluationsById[ticket.id].state" />
                  <span class="small tabular-nums text-secondary">
                    {{
                      store.formatSlaRemaining(store.slaEvaluationsById[ticket.id].remainingMinutes)
                    }}
                  </span>
                </div>
              </td>
              <td class="small">{{ ticket.assignee }}</td>
              <td>
                <span v-if="ticket.aiVerifiedBy" class="ops-status-pill is-healthy">
                  <i class="bi bi-patch-check-fill" aria-hidden="true"></i>
                  Đã xác nhận
                </span>
                <span v-else class="small text-secondary">Chưa gắn</span>
              </td>
              <td class="text-end">
                <button
                  type="button"
                  class="btn btn-sm btn-outline-primary"
                  @click="selectedTicketId = ticket.id"
                >
                  Chi tiết
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <IncidentFormModal
      :is-open="createModalOpen"
      :services="store.services"
      @close="createModalOpen = false"
      @submit="handleCreateTicket"
    />

    <IncidentDetailDrawer
      :ticket="selectedTicket"
      :sla="selectedSla"
      :formatted-remaining="
        selectedSla ? store.formatSlaRemaining(selectedSla.remainingMinutes) : ''
      "
      @close="selectedTicketId = null"
      @update-status="handleStatusUpdate"
      @open-in-ai-triage="handleOpenAiTriage"
    />
  </div>
</template>
