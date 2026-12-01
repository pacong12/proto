// @vitest-environment happy-dom
/* eslint-disable vue/one-component-per-file -- small inline harness components per test */
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { useFreshKeys, vReveal } from '../src/composables/motion';
import { FeeFlowDiagram, ParticleField, ParticleShape } from '../src/components/motion';

interface Row {
  id: string;
}

function mountFreshKeys(initial: Row[]) {
  const rows = ref<Row[]>(initial);
  let api!: ReturnType<typeof useFreshKeys<Row>>;
  const wrapper = mount(
    defineComponent({
      setup() {
        api = useFreshKeys(rows, (r) => r.id, 1000);
        return () => h('div');
      },
    }),
  );
  return { rows, api: () => api, wrapper };
}

describe('useFreshKeys', () => {
  it('never marks the rows of the first load as fresh', async () => {
    const { rows, api } = mountFreshKeys([]);
    rows.value = [{ id: 'a' }, { id: 'b' }];
    await nextTick();
    expect(api().isFresh({ id: 'a' })).toBe(false);
    expect(api().isFresh({ id: 'b' })).toBe(false);
  });

  it('marks rows that arrive later as fresh, then lets them settle', async () => {
    vi.useFakeTimers();
    const { rows, api } = mountFreshKeys([{ id: 'a' }]);
    rows.value = [{ id: 'new' }, { id: 'a' }];
    await nextTick();
    expect(api().isFresh({ id: 'new' })).toBe(true);
    expect(api().isFresh({ id: 'a' })).toBe(false);

    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(api().isFresh({ id: 'new' })).toBe(false);
    vi.useRealTimers();
  });
});

describe('vReveal', () => {
  it('shows the element at once without IntersectionObserver', () => {
    const original = globalThis.IntersectionObserver;
    // @ts-expect-error simulate a browser without IntersectionObserver
    delete globalThis.IntersectionObserver;
    const wrapper = mount(
      defineComponent({
        directives: { reveal: vReveal },
        template: '<p v-reveal="120">hello</p>',
      }),
    );
    expect(wrapper.get('p').attributes('data-reveal')).toBe('shown');
    expect(wrapper.get('p').attributes('style')).toContain('--reveal-delay: 120ms');
    globalThis.IntersectionObserver = original;
  });
});

describe('FeeFlowDiagram', () => {
  const items = [
    { label: 'Creator', percent: 40 },
    { label: 'Buyback', percent: 0 },
    { label: 'Holders', percent: 60 },
  ];

  it('lists every destination with its share and draws one flow per branch', () => {
    const wrapper = mount(FeeFlowDiagram, { props: { sourceLabel: 'Tax revenue', items } });
    const rows = wrapper.findAll('li');
    expect(rows.map((r) => r.text())).toEqual(['Creator40%', 'Buyback0%', 'Holders60%']);
    expect(wrapper.findAll('path')).toHaveLength(3);
    expect(wrapper.text()).toContain('Tax revenue');
  });

  it('keeps empty branches still and faint', () => {
    const wrapper = mount(FeeFlowDiagram, { props: { sourceLabel: 'Tax', items } });
    const paths = wrapper.findAll('path');
    expect(paths[0]!.classes()).toContain('motion-dash-flow');
    expect(paths[1]!.classes()).not.toContain('motion-dash-flow');
    expect(wrapper.findAll('li')[1]!.classes()).toContain('opacity-50');
  });
});

describe('ParticleField', () => {
  it('renders a decorative canvas hidden from assistive technology', () => {
    const wrapper = mount(ParticleField);
    expect(wrapper.get('canvas').attributes('aria-hidden')).toBe('true');
  });
});

describe('ParticleShape', () => {
  it('keeps the text readable for screen readers behind its canvas', () => {
    const wrapper = mount(ParticleShape, { props: { text: '404', width: 200, height: 80 } });
    expect(wrapper.get('canvas').attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('.sr-only').text()).toBe('404');
    expect(wrapper.attributes('style')).toContain('width: 200px');
  });
});
