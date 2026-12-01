// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { ShadcnAreaChart } from '../src/components/ui/chart';

describe('area chart', () => {
  it('never draws below its zero baseline after a spike', () => {
    const data = [0, 80, 100, 20, 0, 1, 2, 2, 1].map((value, i) => ({ label: `${i}`, value }));
    const height = 240;
    const wrapper = mount(ShadcnAreaChart, { props: { data, height } });
    const line = wrapper.findAll('path').find((p) => !p.attributes('d')?.includes('Z'));
    const ys = (line?.attributes('d') ?? '')
      .replace(/[MCL,]/g, ' ')
      .trim()
      .split(/\s+/)
      .map(Number)
      .filter((_, i) => i % 2 === 1);
    const baseline = height - 36; // top padding + plot height
    expect(ys.length).toBeGreaterThan(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(baseline + 0.05);
  });

  it('runs the line and the area from the left edge to the right edge', () => {
    const data = [5, 10, 7].map((value, i) => ({ label: `${i}`, value }));
    const wrapper = mount(ShadcnAreaChart, { props: { data } });
    const paths = wrapper.findAll('path').map((p) => p.attributes('d') ?? '');
    const line = paths.find((d) => !d.includes('Z'))!;
    expect(line.startsWith('M 0 ')).toBe(true);
    expect(line).toMatch(/L 1000 [\d.]+$/);
    expect(paths.find((d) => d.includes('Z'))).toContain('L 0 ');
  });

  it('keeps a count axis as short as its largest value needs', () => {
    const data = [0, 1, 0].map((value, i) => ({ label: `${i}`, value }));
    const wrapper = mount(ShadcnAreaChart, { props: { data, isCurrency: false } });
    const ticks = wrapper.findAll('[aria-hidden="true"] > span').map((t) => t.text());
    expect(ticks).toContain('1');
    expect(ticks).not.toContain('4');
  });

  it('keeps the first and last x labels inside the plot', () => {
    const data = Array.from({ length: 7 }, (_, i) => ({ label: `d${i}`, value: i }));
    const wrapper = mount(ShadcnAreaChart, { props: { data } });
    const labels = wrapper.findAll('span').filter((s) => /^d\d$/.test(s.text()));
    expect(labels[0]!.attributes('style')).toContain('left: 0%');
    expect(labels[labels.length - 1]!.classes()).toContain('-translate-x-full');
  });

  it('draws the line in and grows bars as an entrance', () => {
    const data = [1, 2, 3].map((value, i) => ({ label: `${i}`, value }));
    const area = mount(ShadcnAreaChart, { props: { data } });
    expect(area.find('path.motion-chart-draw').exists()).toBe(true);
    const bars = mount(ShadcnAreaChart, { props: { data, mode: 'bar' } });
    expect(bars.findAll('rect.motion-chart-bar')).toHaveLength(3);
  });
});
