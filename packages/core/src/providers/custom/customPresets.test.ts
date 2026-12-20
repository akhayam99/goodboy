import { describe, expect, it } from 'vitest';
import { ACP_PRESETS } from '../acp/acpPresets';
import { checkCustomBaseUrl } from './customBaseUrl';
import { CUSTOM_PRESETS } from './customPresets';

describe('provider presets', () => {
  it('ships only a base URL the custom provider accepts, and a source for each', () => {
    for (const preset of CUSTOM_PRESETS) {
      expect(checkCustomBaseUrl({ value: preset.baseUrl }).kind).toBe('ok');
      expect(preset.baseUrl.endsWith('/')).toBe(false);
      expect(URL.canParse(preset.sourceUrl)).toBe(true);
      expect(new URL(preset.sourceUrl).protocol).toBe('https:');
    }
  });

  it('keeps local models on localhost and keyless, and every other API on https with a key', () => {
    for (const preset of CUSTOM_PRESETS) {
      const isLocal = preset.domain === 'local';
      expect(new URL(preset.baseUrl).hostname === 'localhost').toBe(isLocal);
      expect(preset.keyPlaceholder !== null).toBe(isLocal);
    }
  });

  it('has unique keys and a published source for every agent preset', () => {
    const keys = [...CUSTOM_PRESETS, ...ACP_PRESETS].map((preset) => preset.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const preset of ACP_PRESETS) {
      expect(new URL(preset.sourceUrl).protocol).toBe('https:');
      expect(preset.command).not.toBe('');
    }
  });

  it('starts Junie with the binary and flag its guide gives', () => {
    const junie = ACP_PRESETS.find((preset) => preset.key === 'junie');
    expect(junie?.command).toBe('junie');
    expect(junie?.argsText).toBe('--acp true');
    expect(junie?.sourceUrl).toBe('https://junie.jetbrains.com/docs/junie-cli-acp.html');
    expect(junie?.installCommand).toBe('curl -fsSL https://junie.jetbrains.com/install.sh | bash');
    expect(junie?.signInStep).toBe(
      'junie in a terminal and choose Continue with JetBrains account',
    );
  });

  it('points Mistral at the API its model list page calls', () => {
    const mistral = CUSTOM_PRESETS.find((preset) => preset.key === 'mistral');
    expect(mistral?.baseUrl).toBe('https://api.mistral.ai/v1');
    expect(mistral?.domain).toBe('api');
    expect(mistral?.sourceUrl).toBe('https://docs.mistral.ai/api/endpoint/models');
  });
});
