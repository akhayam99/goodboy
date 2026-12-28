import { formatError } from '@goodboy/ui';
import {
  SETTING_VOICE_REPLY,
  SETTING_VOICE_REPLY_IN_CALLS,
} from '../../../../features/settings/settings';
import { voiceReplyCancel } from '../../../../features/voice/commands/voiceReplyCancel';
import { voiceReplyDownload } from '../../../../features/voice/commands/voiceReplyDownload';
import { voiceReplyRemove } from '../../../../features/voice/commands/voiceReplyRemove';
import { voiceReplyStatus } from '../../../../features/voice/commands/voiceReplyStatus';
import { parsedReplyVoiceOf } from '../../../../features/voice/reply/parsedReplyVoiceOf';
import { parsedReplyVoiceListOf } from '../../../../features/voice/reply/parsedReplyVoiceListOf';
import { parsedReplyVoicesOf } from '../../../../features/voice/reply/parsedReplyVoicesOf';
import { isReplyVoiceOnItsWay } from '../../../../features/voice/reply/isReplyVoiceOnItsWay';
import { replyVoicesOfferedOf } from '../../../../features/voice/reply/replyVoicesOfferedOf';
import { replyVoicesWith } from '../../../../features/voice/reply/replyVoicesWith';
import type { ReplyVoice } from '../../../../features/voice/reply/replyTypes';
import { NOTHING_CHANGED } from '../../notifications/errorRecovery';
import type { GetFn, SetFn, SetReplyVoiceParams } from '../types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type SaveParams = SetReplyVoiceParams & {
  readonly key?: string;
};

type RunParams = {
  readonly command: () => Promise<ReadonlyArray<ReplyVoice>>;
  readonly title: string;
};

export const createReplyActions = ({ set, get }: Deps) => {
  const known = (): ReadonlyArray<ReplyVoice> => get().voiceReplyVoices?.voices ?? [];

  const offered = (): ReadonlyArray<ReplyVoice> =>
    replyVoicesOfferedOf({ voices: get().voiceReplyVoices, spoken: get().voiceLanguage.spoken });

  const run = async ({ command, title }: RunParams): Promise<void> => {
    try {
      for (const voice of await command()) {
        get().noteReplyVoice({ voice });
      }
    } catch (error: unknown) {
      void get().reportError({
        title,
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-reply-model',
      });
    }
  };

  const save = async ({ isOn, key = SETTING_VOICE_REPLY }: SaveParams): Promise<boolean> => {
    try {
      await get().saveSetting(key, isOn ? 'true' : 'false');
      return true;
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't save the reply voice",
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-reply',
      });
      return false;
    }
  };

  const download = async (): Promise<void> => {
    const languages = offered()
      .filter(({ model }) => model.state === 'idle' || model.state === 'failed')
      .map(({ language }) => language);
    if (languages.length === 0) {
      return;
    }
    await run({
      command: async () =>
        parsedReplyVoiceListOf({ value: await voiceReplyDownload({ languages }) }),
      title: "Couldn't download the voice",
    });
  };

  const cancel = async (): Promise<void> => {
    if (!known().some(({ model }) => isReplyVoiceOnItsWay({ state: model.state }))) {
      return;
    }
    await run({
      command: async () => parsedReplyVoiceListOf({ value: await voiceReplyCancel() }),
      title: "Couldn't cancel the voice download",
    });
  };

  const remove = async (): Promise<void> => {
    for (const { language } of known().filter(({ model }) => model.state === 'ready')) {
      await run({
        command: async () => {
          const voice = parsedReplyVoiceOf({ value: await voiceReplyRemove({ language }) });
          return voice === null ? [] : [voice];
        },
        title: "Couldn't remove the voice",
      });
    }
  };

  return {
    loadReplyVoices: async (): Promise<void> => {
      try {
        const [status] = await Promise.all([
          voiceReplyStatus(),
          get().loadSetting(SETTING_VOICE_REPLY),
          get().loadSetting(SETTING_VOICE_REPLY_IN_CALLS),
        ]);
        const read = parsedReplyVoicesOf({ value: status });
        if (read === null) {
          return;
        }
        set({
          voiceReplyVoices: known().reduce(
            (voices, voice) => replyVoicesWith({ voices, voice }),
            read,
          ),
        });
      } catch (error: unknown) {
        console.warn(`reply voice status failed: ${formatError(error)}`);
      }
    },
    setReplyVoice: async ({ isOn }: SetReplyVoiceParams): Promise<void> => {
      if (await save({ isOn })) {
        await (isOn ? download() : cancel());
      }
    },
    setReplyInCalls: ({ isOn }: SetReplyVoiceParams): Promise<boolean> =>
      save({ isOn, key: SETTING_VOICE_REPLY_IN_CALLS }),
    downloadReplyVoices: download,
    cancelReplyVoices: async (): Promise<void> => {
      const hasVoice = offered().some(({ model }) => model.state === 'ready');
      if (hasVoice || (await save({ isOn: false }))) {
        await cancel();
      }
    },
    removeReplyVoices: async (): Promise<void> => {
      if (await save({ isOn: false })) {
        await remove();
      }
    },
  };
};
