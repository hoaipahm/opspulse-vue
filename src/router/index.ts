import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import AiTriageView from '@/views/AiTriageView.vue';
import IncidentsView from '@/views/IncidentsView.vue';
import RolloutHandoverView from '@/views/RolloutHandoverView.vue';
import ServiceMonitorView from '@/views/ServiceMonitorView.vue';

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'monitor',
    component: ServiceMonitorView,
    meta: { title: 'Giám sát Hệ thống & Sự cố Tiềm ẩn' },
  },
  {
    path: '/incidents',
    name: 'incidents',
    component: IncidentsView,
    meta: { title: 'Quản lý Sự cố & SLA' },
  },
  {
    path: '/ai-triage',
    name: 'ai-triage',
    component: AiTriageView,
    meta: { title: 'AI Phân tích Log & Kiểm chứng' },
  },
  {
    path: '/rollout',
    name: 'rollout',
    component: RolloutHandoverView,
    meta: { title: 'Triển khai Địa bàn & Tài liệu' },
  },
];

export const router = createRouter({
  // Hash history guarantees clean static hosting on GitHub Pages and Vercel without server rewrites.
  history: createWebHashHistory(),
  routes,
  linkActiveClass: 'active',
});
