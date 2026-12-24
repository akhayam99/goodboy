import { formatError } from '@goodboy/ui';
import { SETTING_VOICE_REPLY } from '../../../../features/settings/settings';
import { voiceReplyCancel } from '../../../../features/voice/commands/voiceReplyCancel';
import { voiceReplyDownload } from '../../../../features/voice/commands/voiceReplyDownload';
import { voiceReplyRemove } from '../../../../features/voice/commands/voiceReplyRemove';
import { voiceReplyStatus } from '../../../../features/voice/commands/voiceReplyStatus';
import { parsedReplyVoiceOf } from '../../../../features/voice/reply/parsedReplyVoiceOf';
import { parsedReplyVoicesOf } from '../../../../features/voice/reply/parsedReplyVoicesOf';
import { replyVoicesOfferedOf } from '../../../../features/voice/reply/replyVoicesOfferedOf';
import { replyVoicesWith } from '../../../../features/voice/reply/replyVoicesWith';
import type { ReplyVoice } from '../../../../features/voice/reply/replyTypes';
import { NOTHING_CHANGED } from '../../notifications/errorRecovery';
import type { GetFn, NoteReplyVoiceParams, SetFn, SetReplyVoiceParams } from '../types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type RunParams = {
  readonly voices: ReadonlyArray<ReplyVoice>;
  readonly command: (params: Pick<ReplyVoice, 'language'>) => Promise<unknown>;
  readonly title: string;
};

export const createReplyActions = ({ set, get }: Deps) => {
  const note = ({ voice }: NoteReplyVoiceParams): void => {
    set(({ voiceReplyVoices: voices }) =>
      voices === null ? {} : { voiceReplyVoices: replyVoicesWith({ voices, voice }) },
    );
  };

  const known = (): ReadonlyArray<ReplyVoice> => get().voiceReplyVoices?.voices ?? [];

  const offered = (): ReadonlyArray<ReplyVoice> =>
    replyVoicesOfferedOf({ voices: get().voiceReplyVoices, spoken: get().voiceLanguage.spoken });

  const run = async ({ voices, command, title }: RunParams): Promise<void> => {
    try {
      for (const { language } of voices) {
        const voice = parsedReplyVoiceOf({ value: await command({ language }) });
        if (voice !== null) {
          note({ voice });
        }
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

  const save = async ({ isOn }: SetReplyVoiceParams): Promise<boolean> => {
    try {
      await get().saveSetting(SETTING_VOICE_REPLY, isOn ? 'true' : 'false');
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

  const download = (): Promise<void> =>
    run({
      voices: offered().filter(({ model }) => model.state === 'idle' || model.state === 'failed'),
      command: voiceReplyDownload,
      title: "Couldn't download the voice",
    });

  const cancel = (): Promise<void> =>
    run({
      voices: known().filter(({ model }) => model.state === 'downloading'),
      command: voiceReplyCancel,
      title: "Couldn't cancel the voice download",
    });

  return {
    noteReplyVoice: note,
    loadReplyVoices: async (): Promise<void> => {
      try {
        const [status] = await Promise.all([
          voiceReplyStatus(),
          get().loadSetting(SETTING_VOICE_REPLY),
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
    downloadReplyVoices: download,
    cancelReplyVoices: async (): Promise<void> => {
      const hasVoice = offered().some(({ model }) => model.state === 'ready');
      if (hasVoice || (await save({ isOn: false }))) {
        await cancel();
      }
    },
    removeReplyVoices: async (): Promise<void> => {
      if (await save({ isOn: false })) {
        await run({
          voices: known().filter(({ model }) => model.state === 'ready'),
          command: voiceReplyRemove,
          title: "Couldn't remove the voice",
        });
      }
    },
  };
};
