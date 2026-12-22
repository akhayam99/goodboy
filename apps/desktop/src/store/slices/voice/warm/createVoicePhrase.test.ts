vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);

import type { TaskModelPreference } from '@goodboy/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../storyHarness';
import { createVoicePhrase } from './createVoicePhrase';
import type { WarmPool } from './createWarmPool';
import type { WarmReply } from './warmTypes';

const model: TaskModelPreference = { providerId: 'anthropic', model: 'haiku' };

const prompt = { systemPrompt: 'rules', userMessage: 'whole prompt', followUp: 'new results' };

const answered = (text: string): WarmReply => ({
  outcome: 'answered',
  text,
  isError: false,
  firstByteMs: 5,
  totalMs: 9,
});

const callsTo = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

const poolOf = (spare: string | null) => {
  const ensure = vi.fn();
  const pool: WarmPool = {
    ensure,
    take: vi.fn(async () => spare),
    close: vi.fn(),
  };
  return { pool, ensure };
};

let replies: Array<WarmReply>;

beforeEach(() => {
  resetStorySpies();
  replies = [];
  stubStoryInvoke({
    voice_warm_start: { processId: 'own' },
    voice_warm_ask: () => replies.shift() ?? answered('{}'),
    voice_warm_close: null,
  });
});

describe('one phrase on a warm process', () => {
  it('sends the whole prompt first and the follow up after, on one process', async () => {
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    replies.push(answered('one'), answered('two'));

    const first = await phrase.ask({ model, prompt, runId: 'r1' });
    const second = await phrase.ask({ model, prompt, runId: 'r2' });

    expect(first).toMatchObject({ error: null, text: 'one' });
    expect(second).toMatchObject({ error: null, text: 'two' });
    expect(callsTo('voice_warm_ask').map(([, args]) => args)).toEqual([
      expect.objectContaining({
        args: expect.objectContaining({ processId: 'spare', userMessage: 'whole prompt' }),
      }),
      expect.objectContaining({
        args: expect.objectContaining({ processId: 'spare', userMessage: 'new results' }),
      }),
    ]);
    expect(callsTo('voice_warm_start')).toHaveLength(0);
  });

  it('answers one-shot when a later round moves to another model', async () => {
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    replies.push(answered('one'), answered('two'));
    await phrase.ask({ model, prompt, runId: 'r1' });

    const second = await phrase.ask({
      model: { providerId: 'opencode', model: 'northwind' },
      prompt,
      runId: 'r2',
    });

    expect(second).toBeNull();
    expect(callsTo('voice_warm_ask')).toHaveLength(1);
  });

  it('starts its own process when no spare is ready', async () => {
    const { pool } = poolOf(null);
    const phrase = createVoicePhrase({ pool });

    await phrase.ask({ model, prompt, runId: 'r1' });

    expect(callsTo('voice_warm_start')).toHaveLength(1);
    expect(callsTo('voice_warm_ask')[0]?.[1]).toMatchObject({ args: { processId: 'own' } });
  });

  it('reports the timing of the round', async () => {
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    replies.push(answered('one'));

    const reply = await phrase.ask({ model, prompt, runId: 'r1' });

    expect(reply).toMatchObject({ timing: { route: 'warm', firstByteMs: 5, totalMs: 9 } });
  });

  it('falls back for the rest of the phrase when the process times out, and says so', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    replies.push({ ...answered(''), outcome: 'timedOut' });

    const first = await phrase.ask({ model, prompt, runId: 'r1' });
    const second = await phrase.ask({ model, prompt, runId: 'r2' });

    expect(first).toBeNull();
    expect(second).toBeNull();
    expect(callsTo('voice_warm_ask')).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('falls back when the process is gone after a stop', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    replies.push({ ...answered(''), outcome: 'closed' });

    await expect(phrase.ask({ model, prompt, runId: 'r1' })).resolves.toBeNull();
    warn.mockRestore();
  });

  it('falls back when the start fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stubStoryInvoke({ voice_warm_start: () => Promise.reject(new Error('no claude')) });
    const { pool } = poolOf(null);
    const phrase = createVoicePhrase({ pool });

    await expect(phrase.ask({ model, prompt, runId: 'r1' })).resolves.toBeNull();
    warn.mockRestore();
  });

  it('hands a provider error back as an error, not as a fallback', async () => {
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    replies.push({ ...answered('usage limit hit'), isError: true });

    await expect(phrase.ask({ model, prompt, runId: 'r1' })).resolves.toEqual({
      error: 'usage limit hit',
    });
    expect(callsTo('voice_warm_close')).toHaveLength(1);
  });

  it('never warms a provider that has no warm transport', async () => {
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });

    const reply = await phrase.ask({
      model: { providerId: 'gemini', model: 'hydrogen' },
      prompt,
      runId: 'r1',
    });

    expect(reply).toBeNull();
    expect(callsTo('voice_warm_ask')).toHaveLength(0);
  });

  it('starts a warm process for an Auto pick that is not anthropic', async () => {
    const { pool } = poolOf(null);
    const phrase = createVoicePhrase({ pool });
    replies.push(answered('one'));
    const northwind: TaskModelPreference = { providerId: 'opencode', model: 'northwind/small' };

    const reply = await phrase.ask({ model: northwind, prompt, runId: 'r1' });

    expect(reply).toMatchObject({ error: null, text: 'one' });
    expect(callsTo('voice_warm_start')[0]?.[1]).toMatchObject({
      args: { providerId: 'opencode', systemPrompt: 'rules' },
    });
    expect(callsTo('voice_warm_ask')).toHaveLength(1);
  });

  it('closes its process and asks the pool for the next spare when the phrase ends', async () => {
    const { pool, ensure } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    await phrase.ask({ model, prompt, runId: 'r1' });

    phrase.close();
    phrase.close();

    expect(callsTo('voice_warm_close')).toEqual([['voice_warm_close', { processId: 'spare' }]]);
    expect(ensure).toHaveBeenCalledTimes(1);
    expect(ensure).toHaveBeenCalledWith({ model, systemPrompt: 'rules' });
  });

  it('answers nothing once the phrase is closed', async () => {
    const { pool } = poolOf('spare');
    const phrase = createVoicePhrase({ pool });
    phrase.close();

    await expect(phrase.ask({ model, prompt, runId: 'r1' })).resolves.toBeNull();
    expect(callsTo('voice_warm_ask')).toHaveLength(0);
  });
});
