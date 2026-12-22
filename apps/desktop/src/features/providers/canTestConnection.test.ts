// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { PROVIDER_IDS } from '@goodboy/types';
import { canTestConnection } from './canTestConnection';

describe('canTestConnection', () => {
  it('tests the account or the model list of six providers, and no other', () => {
    const testable = PROVIDER_IDS.filter((providerId) => canTestConnection({ providerId }));

    expect(testable).toEqual(['anthropic', 'cursor', 'codex', 'gemini', 'copilot', 'opencode']);
  });
});
