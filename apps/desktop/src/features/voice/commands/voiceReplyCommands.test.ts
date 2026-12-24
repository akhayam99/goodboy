import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../store/storyHarness';
import { voiceReplyCancel } from './voiceReplyCancel';
import { voiceReplyDownload } from './voiceReplyDownload';
import { voiceReplyRemove } from './voiceReplyRemove';
import { voiceReplySpeak } from './voiceReplySpeak';
import { voiceReplyStatus } from './voiceReplyStatus';
import { voiceReplyStop } from './voiceReplyStop';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

beforeEach(() => {
  resetStorySpies();
  stubStoryInvoke({
    voice_reply_status: () => ({ support: 'unsupported', voices: [] }),
    voice_reply_speak: () => null,
    voice_reply_stop: () => null,
    voice_reply_model_download: () => null,
    voice_reply_model_cancel: () => null,
    voice_reply_model_remove: () => null,
  });
});

describe('reply voice command wrappers', () => {
  it('reads the status', async () => {
    expect(await voiceReplyStatus()).toEqual({ support: 'unsupported', voices: [] });
  });

  it('names the window that speaks and the one that stops', async () => {
    const said = { windowLabel: 'win-2', replyId: 'reply-1', language: 'it', text: 'Fatto.' };
    await voiceReplySpeak(said);
    await voiceReplyStop({ windowLabel: 'win-2' });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_reply_speak', said);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_reply_stop', {
      windowLabel: 'win-2',
    });
  });

  it.each([
    ['voice_reply_model_download', voiceReplyDownload],
    ['voice_reply_model_cancel', voiceReplyCancel],
    ['voice_reply_model_remove', voiceReplyRemove],
  ])('%s names its language', async (command, call) => {
    await call({ language: 'it' });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith(command, { language: 'it' });
  });
});
