import { describe, expect, it, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import IncidentFormModal from '@/components/IncidentFormModal.vue';
import { routes } from '@/router';
import { useOperationsStore } from '@/stores/operationsStore';
import AiTriageView from '@/views/AiTriageView.vue';

describe('Vue Components — Form Validation & AI Human Verification Gate', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setActivePinia(createPinia());
  });

  it('IncidentFormModal shows inline validation errors on empty submission and emits when valid', async () => {
    const store = useOperationsStore();
    const wrapper = mount(IncidentFormModal, {
      props: {
        isOpen: true,
        services: store.services,
      },
    });

    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
    expect(wrapper.text()).toContain('Tiêu đề sự cố phải có ít nhất 5 ký tự.');
    expect(wrapper.text()).toContain('Mô tả triệu chứng phải có ít nhất 10 ký tự.');

    await wrapper.find('#inc-title').setValue('Lỗi timeout API đối soát');
    await wrapper.find('#inc-description').setValue('Độ trễ phản hồi vượt 1200ms tại Cầu Giấy.');
    await wrapper.find('form').trigger('submit');

    const emitted = wrapper.emitted('submit');
    expect(emitted).toBeDefined();
    expect(emitted?.[0][0]).toMatchObject({
      title: 'Lỗi timeout API đối soát',
      priority: 'P2',
    });
  });

  it('AiTriageView requires engineer verification checkbox before saving report to incident', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes,
    });
    await router.push('/ai-triage');
    await router.isReady();

    const wrapper = mount(AiTriageView, {
      global: {
        plugins: [router],
      },
    });

    // Run local redacted analysis
    const analyzeBtn = wrapper.findAll('button').find((b) => b.text().includes('Ẩn danh Log'));
    expect(analyzeBtn).toBeDefined();
    await analyzeBtn!.trigger('click');

    // Save button must stay disabled before engineer checks verification box
    const saveBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Xác nhận & Lưu Báo cáo'));
    expect(saveBtn).toBeDefined();
    expect((saveBtn!.element as HTMLButtonElement).disabled).toBe(true);

    // Check engineer confirmation box and save
    await wrapper.find('#confirm-human-verify').setValue(true);
    expect((saveBtn!.element as HTMLButtonElement).disabled).toBe(false);
    await saveBtn!.trigger('click');

    expect(wrapper.text()).toContain('Đã kiểm chứng và lưu báo cáo nguyên nhân');
  });
});
