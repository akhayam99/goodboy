import { describe, expect, it, vi } from 'vitest';
import { askVoiceCoordinator } from './askVoiceCoordinator';
import { buildVoicePrompt } from './buildVoicePrompt';
import { VOICE_FIXTURE } from './voiceFixture';
import type { VoiceCompleteParams } from './voiceTypes';

const VALID = JSON.stringify({
  steps: [{ command: 'session.open', args: { session: { spoken: 'webhook di payments' } } }],
});
const INVENTED = JSON.stringify({
  steps: [{ command: 'session.nuke', args: {} }],
});

describe('askVoiceCoordinator', () => {
  it('returns the plan of a valid first answer with one call', async () => {
    const complete = vi.fn(async (_params: VoiceCompleteParams) => VALID);
    const answer = await askVoiceCoordinator({ input: VOICE_FIXTURE, complete });
    expect(answer.kind).toBe('plan');
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('retries once with the validation error and keeps the second plan', async () => {
    const complete = vi
      .fn<(params: VoiceCompleteParams) => Promise<string>>()
      .mockResolvedValueOnce(INVENTED)
      .mockResolvedValueOnce(VALID);
    const answer = await askVoiceCoordinator({ input: VOICE_FIXTURE, complete });
    expect(answer.kind).toBe('plan');
    expect(complete).toHaveBeenCalledTimes(2);
    const retry = complete.mock.calls[1]?.[0]?.prompt;
    expect(retry?.userMessage).toContain('Your last answer was rejected: Step 1: session.nuke');
    expect(retry?.systemPrompt).toBe(buildVoicePrompt(VOICE_FIXTURE).systemPrompt);
  });

  it('answers not understood after a second invalid answer, with no third call', async () => {
    const complete = vi.fn(async (_params: VoiceCompleteParams) => INVENTED);
    const answer = await askVoiceCoordinator({ input: VOICE_FIXTURE, complete });
    expect(answer).toEqual({ kind: 'notUnderstood' });
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it('lets a failed call reach the caller', async () => {
    const complete = vi.fn(async (_params: VoiceCompleteParams): Promise<string> => {
      throw new Error('usage limit');
    });
    await expect(askVoiceCoordinator({ input: VOICE_FIXTURE, complete })).rejects.toThrow(
      'usage limit',
    );
  });
});
