<script setup lang="ts">
import { computed } from 'vue';
import type { IncidentPriority, IncidentStatus, ServiceStatus, SlaBreachState } from '@/domain/models';

const props = defineProps<{
  variant:
    | ServiceStatus
    | IncidentPriority
    | IncidentStatus
    | SlaBreachState;
}>();

interface BadgeConfig {
  readonly label: string;
  readonly toneClass: string;
  readonly iconClass: string;
}

const BADGE_MAP: Record<
  ServiceStatus | IncidentPriority | IncidentStatus | SlaBreachState,
  BadgeConfig
> = {
  HEALTHY: {
    label: 'Ổn định',
    toneClass: 'is-healthy',
    iconClass: 'bi-check-circle-fill',
  },
  DEGRADED: {
    label: 'Suy giảm',
    toneClass: 'is-degraded',
    iconClass: 'bi-exclamation-triangle-fill',
  },
  CRITICAL: {
    label: 'Nghiêm trọng',
    toneClass: 'is-critical',
    iconClass: 'bi-x-octagon-fill',
  },
  P1: {
    label: 'P1 — Khẩn cấp (30p)',
    toneClass: 'is-critical',
    iconClass: 'bi-fire',
  },
  P2: {
    label: 'P2 — Cao (2g)',
    toneClass: 'is-degraded',
    iconClass: 'bi-exclamation-circle-fill',
  },
  P3: {
    label: 'P3 — Thường (8g)',
    toneClass: 'is-neutral',
    iconClass: 'bi-info-circle-fill',
  },
  OPEN: {
    label: 'Chờ tiếp nhận',
    toneClass: 'is-degraded',
    iconClass: 'bi-hourglass-split',
  },
  IN_PROGRESS: {
    label: 'Đang xử lý',
    toneClass: 'is-neutral',
    iconClass: 'bi-wrench-adjustable',
  },
  RESOLVED: {
    label: 'Đã khắc phục',
    toneClass: 'is-healthy',
    iconClass: 'bi-check2-all',
  },
  ON_TRACK: {
    label: 'Trong hạn SLA',
    toneClass: 'is-healthy',
    iconClass: 'bi-clock',
  },
  AT_RISK: {
    label: 'Sắp chạm ngưỡng SLA',
    toneClass: 'is-degraded',
    iconClass: 'bi-alarm-fill',
  },
  BREACHED: {
    label: 'Quá hạn SLA',
    toneClass: 'is-critical',
    iconClass: 'bi-exclamation-octagon-fill',
  },
  MET: {
    label: 'Đạt SLA',
    toneClass: 'is-healthy',
    iconClass: 'bi-patch-check-fill',
  },
};

const config = computed(() => BADGE_MAP[props.variant]);
</script>

<template>
  <span class="ops-status-pill" :class="config.toneClass">
    <i class="bi" :class="config.iconClass" aria-hidden="true"></i>
    <span>{{ config.label }}</span>
  </span>
</template>
