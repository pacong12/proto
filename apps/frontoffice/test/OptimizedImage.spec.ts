// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import OptimizedImage from '../src/components/ui/OptimizedImage.vue';

describe('OptimizedImage', () => {
  it('shows the initials at once, without a skeleton, until the logo loads', async () => {
    const wrapper = mount(OptimizedImage, {
      props: { src: 'ipfs://bafymissing', alt: 'Missing', fallbackText: 'GLASSCAT' },
    });
    expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('GLA');
    // The logo covers the initials once it arrives.
    await wrapper.find('img').trigger('load');
    expect(wrapper.text()).not.toContain('GLA');
  });

  it('shows the initials for a token without a logo', () => {
    const wrapper = mount(OptimizedImage, { props: { alt: 'No logo', fallbackText: 'TT' } });
    expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('TT');
  });
});
