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
    const said = {
      windowLabel: 'win-2',
      replyId: 'reply-1',
      language: 'it',
      text: 'Fatto.',
      isAsk: false,
    };
    await voiceReplySpeak(said);
    await voiceReplyStop({ windowLabel: 'win-2' });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_reply_speak', said);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_reply_stop', {
      windowLabel: 'win-2',
    });
  });

  it('names every language of a download in one call, and the one it removes', async () => {
    await voiceReplyDownload({ languages: ['it', 'en'] });
    await voiceReplyRemove({ language: 'it' });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_reply_model_download', {
      languages: ['it', 'en'],
    });
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_reply_model_remove', {
      language: 'it',
    });
  });

  it('cancels every download at once', async () => {
    await voiceReplyCancel();

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_reply_model_cancel');
  });
});
