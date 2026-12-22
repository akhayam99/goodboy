import { describe, expect, it } from 'vitest';
import { askProviderCli } from './askProviderCli';

describe('askProviderCli', () => {
  it.each(['codex', 'opencode', 'cursor'])(
    'says %s needs the running app because its one-shot lives behind summarize_session',
    async (providerId) => {
      await expect(
        askProviderCli({
          providerId,
          model: 'any',
          effort: null,
          systemPrompt: 'You are the assistant of a developer',
          userMessage: 'open the ledger-core session',
        }),
      ).rejects.toThrow(/needs the running app.*summarize_session/u);
    },
  );
});
