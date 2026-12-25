// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { CopilotIcon } from '../components/CopilotIcon';

afterEach(cleanup);

describe('CopilotIcon', () => {
  it('takes the size from its prop and drops glyph props the other brand marks drop', () => {
    const { container } = render(<CopilotIcon size={16} weight="bold" />);

    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('16');
    expect(svg?.getAttribute('height')).toBe('16');
    expect(svg?.hasAttribute('weight')).toBe(false);
  });
});
