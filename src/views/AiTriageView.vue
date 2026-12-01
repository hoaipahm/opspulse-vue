<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { SAMPLE_RAW_LOGS } from '@/domain/seedData';
import type { AiTriageDraft, IncidentPriority, RegionCode } from '@/domain/models';
import { AppError } from '@/domain/errors';
import { useOperationsStore } from '@/stores/operationsStore';

const route = useRoute();
const store = useOperationsStore();

const rawLog = ref<string>(SAMPLE_RAW_LOGS[0].rawLog);
const selectedIncidentId = ref<string>(
  typeof route.query.incidentId === 'string'
    ? route.query.incidentId
    : (store.incidents[0]?.id ?? ''),
);

const context = reactive<{
  serviceName: string;
  region: RegionCode;
  priority: IncidentPriority;
  environment: 'staging' | 'production';
}>({
  serviceName: SAMPLE_RAW_LOGS[0].serviceName,
  region: SAMPLE_RAW_LOGS[0].region,
  priority: SAMPLE_RAW_LOGS[0].priority,
  environment: 'production',
});

const useExternalAi = ref(false);
const externalEndpoint = ref('https://api.openai.com/v1/chat/completions');
const externalModel = ref('gpt-4o-mini');
const externalApiKey = ref('');

const draft = ref<AiTriageDraft | null>(null);
const isAnalyzing = ref(false);
const analysisError = ref('');

const verificationForm = reactive({
  verifiedRootCause: '',
  remediationPlan: '',
  verifiedBy: 'Phạm Thế Hoài',
  engineerConfirmed: false,
});
const saveMessage = ref('');
const saveError = ref('');

watch(
  () => route.query.incidentId,
  (id) => {
    if (typeof id === 'string') {
      selectedIncidentId.value = id;
    }
  },
);

const liveRedaction = computed(() => {
  try {
    return store.logRedactor.redact(rawLog.value);
  } catch {
    return null;
  }
});

function loadSampleLog(sampleId: string): void {
  const sample = SAMPLE_RAW_LOGS.find((item) => item.id === sampleId);
  if (!sample) {
    return;
  }
  rawLog.value = sample.rawLog;
  context.serviceName = sample.serviceName;
  context.region = sample.region;
  context.priority = sample.priority;
  draft.value = null;
  analysisError.value = '';
  saveMessage.value = '';
}

async function runAnalysis(): Promise<void> {
  analysisError.value = '';
  saveMessage.value = '';
  saveError.value = '';
  isAnalyzing.value = true;

  try {
    const result = useExternalAi.value
      ? await store.aiTriageService.analyzeWithExternalEndpoint(rawLog.value, context, {
          endpointUrl: externalEndpoint.value,
          apiKey: externalApiKey.value,
          model: externalModel.value,
        })
      : store.aiTriageService.analyzeLocally(rawLog.value, context);

    draft.value = result;
    verificationForm.verifiedRootCause = result.rootCauseHypothesis;
    verificationForm.remediationPlan = result.remediationSteps.join('\n');
    verificationForm.engineerConfirmed = false;
  } catch (error) {
    analysisError.value =
      error instanceof AppError
        ? error.message
        : 'Không thể phân tích log. Vui lòng kiểm tra dữ liệu đầu vào.';
  } finally {
    isAnalyzing.value = false;
  }
}

function saveVerifiedReport(): void {
  saveMessage.value = '';
  saveError.value = '';

  if (!selectedIncidentId.value) {
    saveError.value = 'Vui lòng chọn Ticket sự cố để gắn báo cáo.';
    return;
  }
  if (!verificationForm.engineerConfirmed) {
    saveError.value = 'Bạn phải tích xác nhận đã tự kiểm chứng kết quả AI trước khi lưu.';
    return;
  }

  try {
    store.attachVerifiedAiReport(selectedIncidentId.value, {
      verifiedRootCause: verificationForm.verifiedRootCause,
      remediationPlan: verificationForm.remediationPlan,
      verifiedBy: verificationForm.verifiedBy,
    });
    saveMessage.value = `Đã kiểm chứng và lưu báo cáo nguyên nhân vào ticket ${selectedIncidentId.value}.`;
  } catch (error) {
    saveError.value =
      error instanceof AppError ? error.message : 'Không thể lưu báo cáo kiểm chứng.';
  }
}
</script>

<template>
  <div class="d-flex flex-column gap-3">
    <section class="ops-panel p-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 class="h5 fw-bold mb-1">AI Phân tích Log &amp; Kiểm soát Rủi ro</h2>
          <p class="small text-secondary mb-0">
            Mọi log/stack trace đều qua lớp <strong>ẩn danh PII &amp; Secret tại trình duyệt</strong> và
            kiểm tra Prompt Injection trước khi xây dựng Prompt hoặc gửi AI.
          </p>
        </div>

        <div class="d-flex flex-wrap gap-2">
          <button
            v-for="sample in SAMPLE_RAW_LOGS"
            :key="sample.id"
            type="button"
            class="btn btn-sm btn-outline-primary btn-touch"
            @click="loadSampleLog(sample.id)"
          >
            <i class="bi bi-file-text me-1" aria-hidden="true"></i>
            {{ sample.label }}
          </button>
        </div>
      </div>

      <div class="row g-3">
        <!-- Left column: Raw input + Security scanner -->
        <div class="col-12 col-lg-6 d-flex flex-column gap-3">
          <div>
            <label for="raw-log-input" class="form-label fw-semibold">
              1. Dán Log / Stack Trace sự cố (dữ liệu thô)
            </label>
            <textarea
              id="raw-log-input"
              v-model="rawLog"
              rows="9"
              class="form-control mono-code small"
              placeholder="Dán log hệ thống, stack trace hoặc thông báo lỗi..."
            ></textarea>
          </div>

          <div class="row g-2">
            <div class="col-12 col-sm-6">
              <label for="triage-service" class="form-label small fw-semibold mb-1">Dịch vụ</label>
              <input
                id="triage-service"
                v-model="context.serviceName"
                type="text"
                class="form-control form-control-sm"
              />
            </div>
            <div class="col-6 col-sm-3">
              <label for="triage-priority" class="form-label small fw-semibold mb-1">Mức độ</label>
              <select id="triage-priority" v-model="context.priority" class="form-select form-select-sm">
                <option value="P1">P1</option>
                <option value="P2">P2</option>
                <option value="P3">P3</option>
              </select>
            </div>
            <div class="col-6 col-sm-3">
              <label for="triage-env" class="form-label small fw-semibold mb-1">Môi trường</label>
              <select id="triage-env" v-model="context.environment" class="form-select form-select-sm">
                <option value="production">Production</option>
                <option value="staging">Staging</option>
              </select>
            </div>
          </div>

          <!-- Redaction telemetry -->
          <div v-if="liveRedaction" class="ops-panel p-3 bg-light">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="small fw-bold">
                <i class="bi bi-shield-check text-success me-1" aria-hidden="true"></i>
                Kết quả quét bảo mật trước AI
              </span>
              <span class="ops-status-pill is-degraded tabular-nums">
                Đã che {{ liveRedaction.totalRedacted }} thực thể nhạy cảm
              </span>
            </div>

            <div v-if="liveRedaction.findings.length > 0" class="d-flex flex-wrap gap-1 mb-2">
              <span
                v-for="finding in liveRedaction.findings"
                :key="finding.kind"
                class="badge text-bg-secondary fw-normal"
              >
                {{ finding.placeholder }} × {{ finding.count }}
              </span>
            </div>
            <div v-else class="small text-secondary mb-2">
              Chưa phát hiện API key, DB URI, email, SĐT hay IP trong đoạn log hiện tại.
            </div>

            <div
              v-if="liveRedaction.promptInjectionWarnings.length > 0"
              class="alert alert-danger py-2 mb-0 small"
              role="alert"
            >
              <div class="fw-bold mb-1">
                <i class="bi bi-exclamation-octagon-fill me-1" aria-hidden="true"></i>
                Cảnh báo Prompt Injection — Chặn gửi AI ngoài:
              </div>
              <ul class="mb-0 ps-3">
                <li v-for="warning in liveRedaction.promptInjectionWarnings" :key="warning">
                  {{ warning }}
                </li>
              </ul>
            </div>
          </div>

          <!-- Optional external AI -->
          <div class="ops-panel p-3">
            <div class="form-check form-switch mb-2">
              <input
                id="toggle-external-ai"
                v-model="useExternalAi"
                class="form-check-input"
                type="checkbox"
              />
              <label class="form-check-label small fw-semibold" for="toggle-external-ai">
                Gọi API AI ngoài (BYOK — Chỉ gửi bản log đã ẩn danh, không lưu API key)
              </label>
            </div>

            <div v-if="useExternalAi" class="row g-2">
              <div class="col-12">
                <label for="ai-endpoint" class="form-label small mb-1">Endpoint (HTTPS / localhost)</label>
                <input
                  id="ai-endpoint"
                  v-model="externalEndpoint"
                  type="url"
                  class="form-control form-control-sm mono-code"
                />
              </div>
              <div class="col-12 col-sm-6">
                <label for="ai-model" class="form-label small mb-1">Model</label>
                <input
                  id="ai-model"
                  v-model="externalModel"
                  type="text"
                  class="form-control form-control-sm mono-code"
                />
              </div>
              <div class="col-12 col-sm-6">
                <label for="ai-key" class="form-label small mb-1">API Key (RAM only)</label>
                <input
                  id="ai-key"
                  v-model="externalApiKey"
                  type="password"
                  class="form-control form-control-sm"
                  autocomplete="off"
                  placeholder="sk-..."
                />
              </div>
            </div>
          </div>

          <div v-if="analysisError" class="alert alert-danger py-2 mb-0" role="alert">
            {{ analysisError }}
          </div>

          <button
            type="button"
            class="btn btn-primary btn-touch"
            :disabled="isAnalyzing"
            @click="runAnalysis"
          >
            <i class="bi bi-cpu me-1" aria-hidden="true"></i>
            {{ isAnalyzing ? 'Đang phân tích...' : '2. Ẩn danh Log & Sinh Bản nháp Phân tích' }}
          </button>
        </div>

        <!-- Right column: Sanitized Diff + Prompt + Human Verification Gate -->
        <div class="col-12 col-lg-6 d-flex flex-column gap-3">
          <div>
            <div class="form-label fw-semibold mb-1">
              Bản Log sau khi ẩn danh (An toàn để đưa vào Prompt)
            </div>
            <pre class="ops-log-surface p-3 mb-0" style="min-height: 155px">{{
              liveRedaction?.sanitizedText || '(Trống)'
            }}</pre>
          </div>

          <div v-if="draft" class="ops-panel p-3 d-flex flex-column gap-3">
            <div>
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                <h3 class="h6 fw-bold mb-0">Prompt có cấu trúc đã sinh</h3>
                <span class="badge text-bg-primary">{{ draft.suspectedCategory }}</span>
              </div>
              <pre class="ops-log-surface p-2 mb-0 small" style="max-height: 140px; overflow: auto">{{
                draft.generatedPrompt
              }}</pre>
            </div>

            <div class="alert alert-warning py-2 mb-0 small">
              <i class="bi bi-info-circle-fill me-1" aria-hidden="true"></i>
              {{ draft.limitationsNote }}
            </div>

            <div>
              <h4 class="small fw-bold mb-1">Các bước xác minh kỹ thuật được đề xuất:</h4>
              <ul class="small text-secondary mb-0 ps-3">
                <li v-for="step in draft.verificationSteps" :key="step">{{ step }}</li>
              </ul>
            </div>

            <hr class="my-1" />

            <!-- Human Verification Gate -->
            <div>
              <h3 class="h6 fw-bold mb-2">
                3. Cổng Kiểm chứng &amp; Xác nhận của Kỹ sư (Bắt buộc trước khi lưu)
              </h3>

              <div v-if="saveMessage" class="alert alert-success py-2 small" role="status">
                {{ saveMessage }}
              </div>
              <div v-if="saveError" class="alert alert-danger py-2 small" role="alert">
                {{ saveError }}
              </div>

              <div class="mb-2">
                <label for="target-ticket-select" class="form-label small fw-semibold mb-1">
                  Gắn vào Ticket sự cố
                </label>
                <select id="target-ticket-select" v-model="selectedIncidentId" class="form-select form-select-sm">
                  <option v-for="ticket in store.incidents" :key="ticket.id" :value="ticket.id">
                    {{ ticket.id }} — {{ ticket.title }}
                  </option>
                </select>
              </div>

              <div class="mb-2">
                <label for="verified-root-cause" class="form-label small fw-semibold mb-1">
                  Nguyên nhân gốc (Kỹ sư tự rà soát &amp; chỉnh sửa)
                </label>
                <textarea
                  id="verified-root-cause"
                  v-model="verificationForm.verifiedRootCause"
                  rows="2"
                  class="form-control form-control-sm"
                ></textarea>
              </div>

              <div class="mb-2">
                <label for="verified-remediation" class="form-label small fw-semibold mb-1">
                  Phương án khắc phục thực tế
                </label>
                <textarea
                  id="verified-remediation"
                  v-model="verificationForm.remediationPlan"
                  rows="2"
                  class="form-control form-control-sm"
                ></textarea>
              </div>

              <div class="mb-2">
                <label for="verified-by" class="form-label small fw-semibold mb-1">
                  Kỹ sư chịu trách nhiệm xác nhận
                </label>
                <input
                  id="verified-by"
                  v-model="verificationForm.verifiedBy"
                  type="text"
                  class="form-control form-control-sm"
                />
              </div>

              <div class="form-check mb-3">
                <input
                  id="confirm-human-verify"
                  v-model="verificationForm.engineerConfirmed"
                  class="form-check-input"
                  type="checkbox"
                />
                <label class="form-check-label small" for="confirm-human-verify">
                  Tôi đã kiểm chứng giả thuyết AI trên log/môi trường thực tế và chịu trách nhiệm về nội dung lưu vào báo cáo.
                </label>
              </div>

              <button
                type="button"
                class="btn btn-success btn-touch w-100"
                :disabled="!verificationForm.engineerConfirmed"
                @click="saveVerifiedReport"
              >
                <i class="bi bi-check2-circle me-1" aria-hidden="true"></i>
                Xác nhận &amp; Lưu Báo cáo vào Ticket
              </button>
            </div>
          </div>

          <div v-else class="ops-panel p-4 text-center text-secondary">
            <i class="bi bi-shield-shaded fs-2 d-block mb-2" aria-hidden="true"></i>
            <p class="small mb-0">
              Bấm <strong>Ẩn danh Log &amp; Sinh Bản nháp Phân tích</strong> để xem Prompt chuẩn hóa và
              mở cổng kiểm chứng kết quả AI.
            </p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
