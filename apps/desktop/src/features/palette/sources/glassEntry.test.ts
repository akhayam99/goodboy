// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { glassEntry } from './glassEntry';

describe('glassEntry', () => {
  it('names what it does now, and does the opposite of the applied look', () => {
    const choose = vi.fn();
    const off = glassEntry({ current: 'glass', choose });
    const on = glassEntry({ current: 'solid', choose });

    expect([off.label, on.label]).toEqual(['Turn off glass', 'Turn on glass']);
    void off.run();
    void on.run();
    expect(choose.mock.calls).toEqual([[{ to: 'solid' }], [{ to: 'glass' }]]);
  });
});
