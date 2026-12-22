vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);

import type { TaskModelPreference } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../storyHarness';
import { createWarmPool, SPARE_IDLE_MS } from './createWarmPool';

const claude = (model: string): TaskModelPreference => ({
  providerId: 'anthropic',
  model,
});

const codex: TaskModelPreference = { providerId: 'codex', model: 'gpt-5' };
const gemini: TaskModelPreference = { providerId: 'gemini', model: 'gemini-3' };

const callsTo = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

let started: number;

beforeEach(() => {
  vi.useFakeTimers();
  resetStorySpies();
  started = 0;
  stubStoryInvoke({
    voice_warm_start: () => {
      started += 1;
      return { processId: `p${started}` };
    },
    voice_warm_close: null,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the spare voice process', () => {
  it('starts one spare and keeps it for the same model and prompt', async () => {
    const pool = createWarmPool();

    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });
    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });

    expect(callsTo('voice_warm_start')).toHaveLength(1);
    await expect(pool.take({ model: claude('haiku'), systemPrompt: 'rules' })).resolves.toBe('p1');
  });

  it('hands the spare to one phrase only', async () => {
    const pool = createWarmPool();
    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });

    await pool.take({ model: claude('haiku'), systemPrompt: 'rules' });

    await expect(pool.take({ model: claude('haiku'), systemPrompt: 'rules' })).resolves.toBeNull();
  });

  it('closes the spare and starts another when the model changes', async () => {
    const pool = createWarmPool();
    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });

    pool.ensure({ model: claude('sonnet'), systemPrompt: 'rules' });
    await vi.advanceTimersByTimeAsync(0);

    expect(callsTo('voice_warm_close')).toEqual([['voice_warm_close', { processId: 'p1' }]]);
    expect(callsTo('voice_warm_start')).toHaveLength(2);
    await expect(pool.take({ model: claude('haiku'), systemPrompt: 'rules' })).resolves.toBeNull();
    await expect(pool.take({ model: claude('sonnet'), systemPrompt: 'rules' })).resolves.toBe('p2');
  });

  it('closes the spare after ten idle minutes', async () => {
    const pool = createWarmPool();
    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });

    await vi.advanceTimersByTimeAsync(SPARE_IDLE_MS);

    expect(callsTo('voice_warm_close')).toEqual([['voice_warm_close', { processId: 'p1' }]]);
    await expect(pool.take({ model: claude('haiku'), systemPrompt: 'rules' })).resolves.toBeNull();
  });

  it('closes the spare when voice goes away', async () => {
    const pool = createWarmPool();
    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });

    pool.close();
    await vi.advanceTimersByTimeAsync(0);

    expect(callsTo('voice_warm_close')).toHaveLength(1);
  });

  it('starts nothing for a provider whose CLI cannot stream, and drops a held spare', async () => {
    const pool = createWarmPool();
    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });

    pool.ensure({ model: gemini, systemPrompt: 'rules' });
    await vi.advanceTimersByTimeAsync(0);

    expect(callsTo('voice_warm_start')).toHaveLength(1);
    expect(callsTo('voice_warm_close')).toHaveLength(1);
  });

  it('keeps no spare for codex, which stays one-shot', async () => {
    const pool = createWarmPool();

    pool.ensure({ model: codex, systemPrompt: 'rules' });
    await vi.advanceTimersByTimeAsync(0);

    expect(callsTo('voice_warm_start')).toHaveLength(0);
  });

  it('keeps no spare when the start fails, and says so once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stubStoryInvoke({
      voice_warm_start: () => Promise.reject(new Error('no claude')),
    });
    const pool = createWarmPool();

    pool.ensure({ model: claude('haiku'), systemPrompt: 'rules' });

    await expect(pool.take({ model: claude('haiku'), systemPrompt: 'rules' })).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
