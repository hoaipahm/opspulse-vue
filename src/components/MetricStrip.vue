<script setup lang="ts">
defineProps<{
  totalServices: number;
  unhealthyServices: number;
  activeIncidentsCount: number;
  atRiskOrBreached: number;
  rolloutReadinessPercent: number;
}>();
</script>

<template>
  <section class="ops-summary-strip mb-4" aria-label="Tổng quan trạng thái vận hành">
    <div class="row g-0">
      <div class="col-12 col-md-6 col-xl-3 ops-summary-cell p-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="small text-secondary fw-medium">Cụm dịch vụ giám sát</span>
          <i class="bi bi-hdd-network text-primary" aria-hidden="true"></i>
        </div>
        <div class="fs-4 fw-bold tabular-nums">{{ totalServices }}</div>
        <div class="small text-secondary">
          <span :class="unhealthyServices > 0 ? 'text-danger fw-semibold' : 'text-success fw-semibold'">
            {{ unhealthyServices }} bất thường
          </span>
          <span> / {{ totalServices - unhealthyServices }} ổn định</span>
        </div>
      </div>

      <div class="col-12 col-md-6 col-xl-3 ops-summary-cell p-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="small text-secondary fw-medium">Ticket sự cố đang mở</span>
          <i class="bi bi-ticket-detailed text-primary" aria-hidden="true"></i>
        </div>
        <div class="fs-4 fw-bold tabular-nums">{{ activeIncidentsCount }}</div>
        <div class="small text-secondary">
          Gồm trạng thái Chờ tiếp nhận &amp; Đang xử lý
        </div>
      </div>

      <div class="col-12 col-md-6 col-xl-3 ops-summary-cell p-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="small text-secondary fw-medium">Cảnh báo ngưỡng SLA</span>
          <i class="bi bi-stopwatch text-warning" aria-hidden="true"></i>
        </div>
        <div
          class="fs-4 fw-bold tabular-nums"
          :class="atRiskOrBreached > 0 ? 'text-danger' : 'text-success'"
        >
          {{ atRiskOrBreached }}
        </div>
        <div class="small text-secondary">
          Ticket quá hạn hoặc còn &le; 25% quỹ SLA
        </div>
      </div>

      <div class="col-12 col-md-6 col-xl-3 ops-summary-cell p-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="small text-secondary fw-medium">Sẵn sàng bàn giao địa bàn</span>
          <i class="bi bi-clipboard2-check text-success" aria-hidden="true"></i>
        </div>
        <div class="fs-4 fw-bold tabular-nums">{{ rolloutReadinessPercent }}%</div>
        <div class="small text-secondary">
          Hoàn thành checklist UAT &amp; chuyển giao
        </div>
      </div>
    </div>
  </section>
</template>
