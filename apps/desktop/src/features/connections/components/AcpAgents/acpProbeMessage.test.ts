// @vitest-environment node
import { ACP_PRESETS } from '@goodboy/core/providers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { acpProbeMessage } from './acpProbeMessage';

const PRESET = ACP_PRESETS[0] ?? null;
const NOT_FOUND = { kind: 'notFound' } as const;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the not-installed message for an agent preset', () => {
  it.each(ACP_PRESETS)('gives $name a step that works on Windows', (preset) => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });

    const text = acpProbeMessage({ result: NOT_FOUND, preset });

    expect(text).toContain('on this PC');
    expect(text).toContain(preset.windowsInstallCommand ?? "from its maker's site");
    expect(text).not.toMatch(/curl|bash/);
  });

  it('keeps the Mac wording and its install command', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' });

    const text = acpProbeMessage({ result: NOT_FOUND, preset: PRESET });

    expect(text).toContain('on this Mac');
    expect(text).toContain(PRESET?.installCommand);
  });
});
