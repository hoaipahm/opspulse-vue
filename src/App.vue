<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import { useOperationsStore } from '@/stores/operationsStore';

const route = useRoute();
const store = useOperationsStore();
const mobileNavOpen = ref(false);

const pageTitle = computed(() => (route.meta.title as string | undefined) ?? 'OpsPulse');

const navItems = [
  { to: '/', label: 'Giám sát Hệ thống', icon: 'bi-activity' },
  { to: '/incidents', label: 'Quản lý Sự cố SLA', icon: 'bi-exclamation-diamond' },
  { to: '/ai-triage', label: 'AI Log & Kiểm chứng', icon: 'bi-shield-lock' },
  { to: '/rollout', label: 'Triển khai & Tài liệu', icon: 'bi-diagram-3' },
];

function handleResetData(): void {
  store.resetDemoData();
}
</script>

<template>
  <div class="ops-shell">
    <!-- Desktop navigation rail -->
    <aside class="ops-rail d-none d-lg-flex flex-column p-3" aria-label="Điều hướng chính">
      <div class="d-flex align-items-center gap-2 pb-3 mb-3 border-bottom border-secondary border-opacity-25">
        <span
          class="d-inline-flex align-items-center justify-content-center rounded bg-primary text-white"
          style="width: 34px; height: 34px"
        >
          <i class="bi bi-broadcast-pin" aria-hidden="true"></i>
        </span>
        <div>
          <div class="fw-bold text-white lh-sm">OpsPulse</div>
          <div class="small" style="color: var(--ops-rail-muted)">Vue 3 · Bootstrap 5</div>
        </div>
      </div>

      <nav class="nav flex-column gap-1 flex-grow-1">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          exact-active-class="active"
        >
          <i class="bi" :class="item.icon" aria-hidden="true"></i>
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="pt-3 mt-3 border-top border-secondary border-opacity-25 small" style="color: var(--ops-rail-muted)">
        <div class="fw-medium text-white mb-1">Nguyên tắc AI An toàn</div>
        <div>Ẩn danh PII/Secret tại trình duyệt trước mọi bước gợi ý chẩn đoán.</div>
      </div>
    </aside>

    <!-- Mobile offcanvas navigation -->
    <div
      v-if="mobileNavOpen"
      class="offcanvas offcanvas-start show text-bg-dark d-lg-none"
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      aria-label="Menu điều hướng di động"
      style="background-color: var(--ops-rail-bg) !important; width: 270px; visibility: visible"
    >
      <div class="offcanvas-header border-bottom border-secondary border-opacity-25">
        <span class="fw-bold text-white">OpsPulse</span>
        <button
          type="button"
          class="btn-close btn-close-white"
          aria-label="Đóng menu"
          @click="mobileNavOpen = false"
        ></button>
      </div>
      <div class="offcanvas-body">
        <nav class="nav flex-column gap-1 ops-mobile-nav">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="nav-link text-white"
            exact-active-class="active"
            @click="mobileNavOpen = false"
          >
            <i class="bi" :class="item.icon" aria-hidden="true"></i>
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>
      </div>
    </div>
    <div
      v-if="mobileNavOpen"
      class="offcanvas-backdrop fade show d-lg-none"
      aria-hidden="true"
      @click="mobileNavOpen = false"
    ></div>

    <!-- Main operational surface -->
    <div class="ops-main">
      <header class="ops-topbar px-3 px-lg-4 py-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <button
            type="button"
            class="btn btn-outline-secondary d-lg-none btn-touch"
            aria-label="Mở menu điều hướng"
            @click="mobileNavOpen = true"
          >
            <i class="bi bi-list" aria-hidden="true"></i>
          </button>
          <h1 class="h5 fw-bold mb-0">{{ pageTitle }}</h1>
        </div>

        <div class="d-flex flex-wrap align-items-center gap-2">
          <span
            class="ops-status-pill"
            :class="store.connectionMode === 'SPORT_BKI_LIVE' ? 'is-healthy' : 'is-neutral'"
            :title="
              store.connectionMode === 'SPORT_BKI_LIVE'
                ? 'Đang đồng bộ trực tiếp từ Sport BKI backend'
                : 'Dữ liệu minh họa lưu cục bộ trong trình duyệt'
            "
          >
            <i
              class="bi"
              :class="
                store.connectionMode === 'SPORT_BKI_LIVE'
                  ? 'bi-plug-fill'
                  : 'bi-database-check'
              "
              aria-hidden="true"
            ></i>
            <span>
              {{
                store.connectionMode === 'SPORT_BKI_LIVE'
                  ? 'Đã kết nối Sport BKI (Live)'
                  : 'Dữ liệu mô phỏng cục bộ'
              }}
            </span>
          </span>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary btn-touch"
            @click="handleResetData"
          >
            <i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>
            Khôi phục dữ liệu mẫu
          </button>
        </div>
      </header>

      <main class="flex-grow-1 p-3 p-lg-4">
        <div v-if="store.recoveredFromCorruption" class="alert alert-warning d-flex align-items-center gap-2 mb-3" role="alert">
          <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
          <span>Dữ liệu localStorage trước đó bị lỗi định dạng và đã được khôi phục an toàn về trạng thái mặc định.</span>
        </div>

        <RouterView />
      </main>
    </div>
  </div>
</template>
