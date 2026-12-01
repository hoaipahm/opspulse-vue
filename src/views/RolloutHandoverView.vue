<script setup lang="ts">
import type { BranchRollout, RolloutStage } from '@/domain/models';
import { useOperationsStore } from '@/stores/operationsStore';

const store = useOperationsStore();

const STAGE_LABELS: Record<RolloutStage, string> = {
  SURVEY: '1. Khảo sát & Tư vấn kịch bản',
  INTEGRATION: '2. Tích hợp & Cấu hình',
  UAT: '3. Nghiệm thu UAT với Khách hàng',
  HANDOVER: '4. Chuyển giao & Đào tạo địa bàn',
};

const DOC_ARTIFACTS = [
  {
    file: 'docs/SRS.md',
    title: 'Đặc tả Yêu cầu Phần mềm (SRS)',
    desc: 'Phạm vi chức năng, tác nhân, quy tắc SLA và tiêu chí nghiệm thu.',
  },
  {
    file: 'docs/ARCHITECTURE.md',
    title: 'Kiến trúc HLD / LLD & Biểu đồ OOP',
    desc: 'Phân tách Presentation / Store / OOP Domain Services và luồng dữ liệu.',
  },
  {
    file: 'docs/openapi.yaml',
    title: 'Đặc tả REST API (OpenAPI / Swagger 3.0)',
    desc: 'Hợp đồng API chuẩn hóa cho Service Health, Incidents và AI Triage.',
  },
  {
    file: 'docs/AI_GOVERNANCE.md',
    title: 'Quản trị Rủi ro & Kiểm chứng AI',
    desc: 'Quy trình Redact PII/Secret, chống Prompt Injection và Anti-Hallucination.',
  },
  {
    file: 'docs/RUNBOOK.md',
    title: 'Sổ tay Vận hành & Xử lý Sự cố (Runbook)',
    desc: 'Hướng dẫn kiểm tra, khoanh vùng nguyên nhân và quy trình khôi phục.',
  },
  {
    file: 'docs/RELEASE_NOTES.md',
    title: 'Ghi chú Phát hành (Release Notes v1.0.0)',
    desc: 'Danh mục thay đổi, kiểm thử hồi quy và điều kiện vận hành.',
  },
];

function completionPercent(rollout: BranchRollout): number {
  if (rollout.checklist.length === 0) {
    return 0;
  }
  const done = rollout.checklist.filter((item) => item.completed).length;
  return Math.round((done / rollout.checklist.length) * 100);
}
</script>

<template>
  <div class="d-flex flex-column gap-4">
    <section class="ops-panel p-3">
      <div class="mb-3">
        <h2 class="h5 fw-bold mb-1">Theo dõi Triển khai, Tích hợp &amp; Bàn giao Địa bàn</h2>
        <p class="small text-secondary mb-0">
          Quản lý tiến độ khảo sát, nghiệm thu UAT và đào tạo chuyển giao cho các đơn vị địa bàn.
        </p>
      </div>

      <div class="row g-3">
        <div v-for="rollout in store.rollouts" :key="rollout.id" class="col-12 col-xl-4">
          <article class="ops-panel p-3 h-100 d-flex flex-column justify-content-between">
            <div>
              <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                <div>
                  <div class="mono-code small text-secondary">{{ rollout.id }} · {{ rollout.region }}</div>
                  <h3 class="h6 fw-bold mb-0">{{ rollout.branchName }}</h3>
                </div>
                <span class="ops-status-pill is-neutral tabular-nums">
                  {{ completionPercent(rollout) }}%
                </span>
              </div>

              <div class="mb-2">
                <label :for="`stage-${rollout.id}`" class="form-label small fw-semibold mb-1">
                  Giai đoạn triển khai
                </label>
                <select
                  :id="`stage-${rollout.id}`"
                  :value="rollout.stage"
                  class="form-select form-select-sm"
                  @change="
                    store.updateRolloutStage(
                      rollout.id,
                      ($event.target as HTMLSelectElement).value as RolloutStage,
                    )
                  "
                >
                  <option v-for="(label, key) in STAGE_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>

              <div class="progress mb-3" style="height: 6px" aria-hidden="true">
                <div
                  class="progress-bar bg-primary"
                  :style="{ width: `${completionPercent(rollout)}%` }"
                ></div>
              </div>

              <div class="d-flex flex-column gap-2 mb-3">
                <div v-for="item in rollout.checklist" :key="item.id" class="form-check">
                  <input
                    :id="`${rollout.id}-${item.id}`"
                    class="form-check-input"
                    type="checkbox"
                    :checked="item.completed"
                    @change="store.toggleRolloutChecklist(rollout.id, item.id)"
                  />
                  <label
                    class="form-check-label small"
                    :class="{ 'text-decoration-line-through text-secondary': item.completed }"
                    :for="`${rollout.id}-${item.id}`"
                  >
                    {{ item.label }}
                  </label>
                </div>
              </div>
            </div>

            <div class="pt-2 border-top small text-secondary">
              <div><strong>Đầu mối:</strong> {{ rollout.leadEngineer }} · Mốc: {{ rollout.targetDate }}</div>
              <div class="mt-1">{{ rollout.handoverNotes }}</div>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="ops-panel p-3">
      <h2 class="h5 fw-bold mb-1">Bộ Tài liệu Kỹ thuật &amp; Chuyển giao (Chuẩn hóa theo Dự án)</h2>
      <p class="small text-secondary mb-3">
        Toàn bộ tài liệu đặc tả, kiến trúc, OpenAPI/Swagger, kiểm thử và quản trị rủi ro AI được quản lý đồng bộ trong thư mục <code>docs/</code> của repository.
      </p>

      <div class="table-responsive">
        <table class="table table-sm align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">Đường dẫn</th>
              <th scope="col">Tên tài liệu</th>
              <th scope="col">Nội dung trọng tâm</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="doc in DOC_ARTIFACTS" :key="doc.file">
              <td class="mono-code small text-primary text-nowrap">{{ doc.file }}</td>
              <td class="fw-semibold small">{{ doc.title }}</td>
              <td class="small text-secondary">{{ doc.desc }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
