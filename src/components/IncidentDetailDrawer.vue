<script setup lang="ts">
import { computed } from 'vue';
import type { IncidentStatus, IncidentTicket } from '@/domain/models';
import type { SlaEvaluation } from '@/services/SlaCalculator';
import StatusBadge from '@/components/StatusBadge.vue';

const props = defineProps<{
  ticket: IncidentTicket | null;
  sla: SlaEvaluation | null;
  formattedRemaining: string;
}>();

const emit = defineEmits<{
  close: [];
  updateStatus: [payload: { id: string; status: IncidentStatus }];
  openInAiTriage: [ticket: IncidentTicket];
}>();

const progressBarClass = computed(() => {
  if (!props.sla) {
    return 'bg-primary';
  }
  if (props.sla.state === 'BREACHED') {
    return 'bg-danger';
  }
  if (props.sla.state === 'AT_RISK') {
    return 'bg-warning';
  }
  return 'bg-success';
});
</script>

<template>
  <div
    v-if="ticket"
    class="offcanvas offcanvas-end show"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-labelledby="drawerIncidentTitle"
    style="width: min(520px, 100vw); visibility: visible; box-shadow: -8px 0 24px rgba(15, 23, 42, 0.14)"
  >
    <div class="offcanvas-header border-bottom">
      <div>
        <div class="mono-code small text-secondary">{{ ticket.id }}</div>
        <h2 id="drawerIncidentTitle" class="h5 fw-bold mb-0">{{ ticket.title }}</h2>
      </div>
      <button
        type="button"
        class="btn-close"
        aria-label="Đóng chi tiết sự cố"
        @click="emit('close')"
      ></button>
    </div>

    <div class="offcanvas-body d-flex flex-column gap-3">
      <div class="d-flex flex-wrap gap-2">
        <StatusBadge :variant="ticket.priority" />
        <StatusBadge :variant="ticket.status" />
        <StatusBadge v-if="sla" :variant="sla.state" />
      </div>

      <div class="ops-panel p-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="small fw-semibold text-secondary">Tiến độ quỹ thời gian SLA</span>
          <span class="small fw-semibold tabular-nums">{{ formattedRemaining }}</span>
        </div>
        <div
          class="progress"
          role="progressbar"
          :aria-valuenow="sla?.elapsedPercent ?? 0"
          aria-valuemin="0"
          aria-valuemax="100"
          style="height: 8px"
        >
          <div
            class="progress-bar"
            :class="progressBarClass"
            :style="{ width: `${sla?.elapsedPercent ?? 0}%` }"
          ></div>
        </div>
        <div class="small text-secondary mt-2 tabular-nums">
          Dịch vụ: <strong>{{ ticket.serviceName }}</strong> ({{ ticket.region }}) · Phụ trách:
          <strong>{{ ticket.assignee }}</strong>
        </div>
      </div>

      <section>
        <h3 class="h6 fw-bold mb-2">Mô tả sự cố</h3>
        <p class="mb-0 text-secondary">{{ ticket.description }}</p>
      </section>

      <section class="ops-panel p-3">
        <h3 class="h6 fw-bold mb-2">Cập nhật trạng thái xử lý</h3>
        <div class="btn-group w-100" role="group" aria-label="Chuyển trạng thái ticket">
          <button
            type="button"
            class="btn btn-sm btn-touch"
            :class="ticket.status === 'OPEN' ? 'btn-primary' : 'btn-outline-secondary'"
            @click="emit('updateStatus', { id: ticket.id, status: 'OPEN' })"
          >
            Chờ tiếp nhận
          </button>
          <button
            type="button"
            class="btn btn-sm btn-touch"
            :class="ticket.status === 'IN_PROGRESS' ? 'btn-primary' : 'btn-outline-secondary'"
            @click="emit('updateStatus', { id: ticket.id, status: 'IN_PROGRESS' })"
          >
            Đang xử lý
          </button>
          <button
            type="button"
            class="btn btn-sm btn-touch"
            :class="ticket.status === 'RESOLVED' ? 'btn-success' : 'btn-outline-secondary'"
            @click="emit('updateStatus', { id: ticket.id, status: 'RESOLVED' })"
          >
            Đã khắc phục
          </button>
        </div>
      </section>

      <section class="ops-panel p-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <h3 class="h6 fw-bold mb-0">Báo cáo nguyên nhân (Đã kiểm chứng)</h3>
          <button
            type="button"
            class="btn btn-sm btn-outline-primary text-nowrap"
            @click="emit('openInAiTriage', ticket)"
          >
            <i class="bi bi-shield-check me-1" aria-hidden="true"></i>
            Phân tích log AI
          </button>
        </div>

        <template v-if="ticket.verifiedRootCause">
          <div class="small mb-2">
            <strong>Nguyên nhân gốc:</strong> {{ ticket.verifiedRootCause }}
          </div>
          <div class="small mb-2">
            <strong>Phương án khắc phục:</strong> {{ ticket.remediationPlan }}
          </div>
          <div class="small text-success fw-medium">
            <i class="bi bi-person-check me-1" aria-hidden="true"></i>
            Xác nhận bởi {{ ticket.aiVerifiedBy }}
          </div>
        </template>
        <p v-else class="small text-secondary mb-0">
          Chưa gắn báo cáo nguyên nhân. Dùng phân hệ <strong>AI Phân tích Log</strong> để ẩn danh
          dữ liệu nhạy cảm, rà soát giả thuyết và xác nhận trước khi lưu.
        </p>
      </section>
    </div>
  </div>
  <div
    v-if="ticket"
    class="offcanvas-backdrop fade show"
    aria-hidden="true"
    @click="emit('close')"
  ></div>
</template>
