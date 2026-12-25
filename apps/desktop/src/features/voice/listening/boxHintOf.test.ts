import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('../../../shared/platform');
});

describe('the box hint', () => {
  it('names the fn hold on a Mac', async () => {
    vi.doMock('../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));
    const { boxHintOf } = await import('./boxHintOf');

    expect(boxHintOf()).toBe('Tell or ask Goodboy. Hold fn to talk.');
  });

  it('names the tap keys elsewhere', async () => {
    vi.doMock('../../../shared/platform', () => ({ currentPlatform: () => 'linux' }));
    const { boxHintOf } = await import('./boxHintOf');

    expect(boxHintOf()).toBe('Tell or ask Goodboy. Tap Ctrl Shift Alt Space to talk.');
  });
});
