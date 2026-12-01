<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import type { IncidentPriority, IncidentTicket, ServiceNode } from '@/domain/models';
import { ValidationError } from '@/domain/errors';

const props = defineProps<{
  isOpen: boolean;
  services: readonly ServiceNode[];
  initialServiceId?: string;
  initialPriority?: IncidentPriority;
  initialTitle?: string;
  initialDescription?: string;
}>();

const emit = defineEmits<{
  close: [];
  submit: [
    payload: {
      title: string;
      serviceId: string;
      priority: IncidentPriority;
      assignee: string;
      description: string;
    },
  ];
}>();

const form = reactive<{
  title: string;
  serviceId: string;
  priority: IncidentPriority;
  assignee: string;
  description: string;
}>({
  title: '',
  serviceId: props.services[0]?.id ?? '',
  priority: 'P2',
  assignee: 'Phạm Thế Hoài',
  description: '',
});

const fieldErrors = reactive<Record<string, string>>({});
const submitError = ref<string>('');
const isSubmitting = ref<boolean>(false);

watch(
  () => props.isOpen,
  (open) => {
    if (!open) {
      return;
    }
    form.title = props.initialTitle ?? '';
    form.serviceId = props.initialServiceId ?? props.services[0]?.id ?? '';
    form.priority = props.initialPriority ?? 'P2';
    form.assignee = 'Phạm Thế Hoài';
    form.description = props.initialDescription ?? '';
    submitError.value = '';
    Object.keys(fieldErrors).forEach((key) => {
      delete fieldErrors[key];
    });
  },
);

function validate(): boolean {
  Object.keys(fieldErrors).forEach((key) => {
    delete fieldErrors[key];
  });

  if (form.title.trim().length < 5) {
    fieldErrors.title = 'Tiêu đề sự cố phải có ít nhất 5 ký tự.';
  }
  if (!form.serviceId) {
    fieldErrors.serviceId = 'Vui lòng chọn dịch vụ bị ảnh hưởng.';
  }
  if (!form.assignee.trim()) {
    fieldErrors.assignee = 'Vui lòng nhập tên kỹ sư tiếp nhận.';
  }
  if (form.description.trim().length < 10) {
    fieldErrors.description = 'Mô tả triệu chứng phải có ít nhất 10 ký tự.';
  }

  return Object.keys(fieldErrors).length === 0;
}

function handleSubmit(): void {
  submitError.value = '';
  if (!validate()) {
    return;
  }
  isSubmitting.value = true;
  try {
    emit('submit', {
      title: form.title.trim(),
      serviceId: form.serviceId,
      priority: form.priority,
      assignee: form.assignee.trim(),
      description: form.description.trim(),
    });
  } catch (error) {
    submitError.value =
      error instanceof ValidationError
        ? error.message
        : 'Không thể tạo ticket sự cố. Vui lòng thử lại.';
  } finally {
    isSubmitting.value = false;
  }
}

export type IncidentFormSubmitted = Pick<
  IncidentTicket,
  'title' | 'serviceId' | 'priority' | 'assignee' | 'description'
>;
</script>

<template>
  <div
    v-if="isOpen"
    class="modal fade show d-block"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-labelledby="createIncidentTitle"
    style="background-color: rgba(15, 23, 42, 0.52)"
  >
    <div class="modal-dialog modal-lg modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h2 id="createIncidentTitle" class="modal-title h5 fw-bold mb-0">
            Tạo Ticket Sự cố Mới
          </h2>
          <button
            type="button"
            class="btn-close"
            aria-label="Đóng hộp thoại"
            @click="emit('close')"
          ></button>
        </div>

        <form novalidate @submit.prevent="handleSubmit">
          <div class="modal-body">
            <div v-if="submitError" class="alert alert-danger py-2" role="alert">
              {{ submitError }}
            </div>

            <div class="mb-3">
              <label for="inc-title" class="form-label fw-medium">
                Tiêu đề sự cố <span class="text-danger">*</span>
              </label>
              <input
                id="inc-title"
                v-model="form.title"
                type="text"
                class="form-control"
                :class="{ 'is-invalid': Boolean(fieldErrors.title) }"
                placeholder="Ví dụ: Độ trễ API đối soát vượt 1000ms tại Cầu Giấy"
                required
              />
              <div v-if="fieldErrors.title" class="invalid-feedback">
                {{ fieldErrors.title }}
              </div>
            </div>

            <div class="row g-3 mb-3">
              <div class="col-12 col-md-6">
                <label for="inc-service" class="form-label fw-medium">
                  Dịch vụ ảnh hưởng <span class="text-danger">*</span>
                </label>
                <select
                  id="inc-service"
                  v-model="form.serviceId"
                  class="form-select"
                  :class="{ 'is-invalid': Boolean(fieldErrors.serviceId) }"
                >
                  <option v-for="svc in services" :key="svc.id" :value="svc.id">
                    {{ svc.name }} ({{ svc.region }})
                  </option>
                </select>
                <div v-if="fieldErrors.serviceId" class="invalid-feedback">
                  {{ fieldErrors.serviceId }}
                </div>
              </div>

              <div class="col-12 col-md-6">
                <label for="inc-priority" class="form-label fw-medium">
                  Mức độ ưu tiên &amp; SLA <span class="text-danger">*</span>
                </label>
                <select id="inc-priority" v-model="form.priority" class="form-select">
                  <option value="P1">P1 — Khẩn cấp (SLA 30 phút)</option>
                  <option value="P2">P2 — Cao (SLA 120 phút)</option>
                  <option value="P3">P3 — Bình thường (SLA 480 phút)</option>
                </select>
              </div>
            </div>

            <div class="mb-3">
              <label for="inc-assignee" class="form-label fw-medium">
                Kỹ sư phụ trách <span class="text-danger">*</span>
              </label>
              <input
                id="inc-assignee"
                v-model="form.assignee"
                type="text"
                class="form-control"
                :class="{ 'is-invalid': Boolean(fieldErrors.assignee) }"
                required
              />
              <div v-if="fieldErrors.assignee" class="invalid-feedback">
                {{ fieldErrors.assignee }}
              </div>
            </div>

            <div class="mb-1">
              <label for="inc-description" class="form-label fw-medium">
                Mô tả triệu chứng &amp; ngữ cảnh <span class="text-danger">*</span>
              </label>
              <textarea
                id="inc-description"
                v-model="form.description"
                rows="3"
                class="form-control"
                :class="{ 'is-invalid': Boolean(fieldErrors.description) }"
                placeholder="Ghi rõ triệu chứng, metric bất thường hoặc mã lỗi ban đầu..."
                required
              ></textarea>
              <div v-if="fieldErrors.description" class="invalid-feedback">
                {{ fieldErrors.description }}
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-outline-secondary btn-touch"
              @click="emit('close')"
            >
              Hủy
            </button>
            <button
              type="submit"
              class="btn btn-primary btn-touch"
              :disabled="isSubmitting"
            >
              <i class="bi bi-plus-circle me-1" aria-hidden="true"></i>
              Lưu Ticket Sự cố
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
