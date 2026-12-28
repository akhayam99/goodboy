import {
  SETTING_VOICE_REPLY,
  SETTING_VOICE_REPLY_IN_CALLS,
} from '../../../../../../features/settings/settings';
import type { ReplyVoice } from '../../../../../../features/voice/reply/replyTypes';
import { aReplyVoice } from '../../../../../../features/voice/testing/aReplyVoice';
import { useAppStore } from '../../../../../../store';

export type ReplyVoiceSeed = 'off' | 'downloading' | 'failed' | 'missing' | 'ready' | 'calls';

const READY_IT = aReplyVoice({ language: 'it', state: 'ready' });
const READY_EN = aReplyVoice({ language: 'en', state: 'ready' });

const VOICES = {
  off: [aReplyVoice({ language: 'it' }), aReplyVoice({ language: 'en' })],
  downloading: [
    aReplyVoice({ language: 'it', state: 'downloading', doneBytes: 384_000_000 }),
    aReplyVoice({ language: 'en', state: 'queued' }),
  ],
  failed: [READY_IT, aReplyVoice({ language: 'en', state: 'failed', failure: 'network' })],
  missing: [READY_IT, aReplyVoice({ language: 'en' })],
  ready: [READY_IT, READY_EN],
  calls: [READY_IT, READY_EN],
} as const satisfies Readonly<Record<ReplyVoiceSeed, ReadonlyArray<ReplyVoice>>>;

type Params = {
  readonly seed: ReplyVoiceSeed;
  readonly isOn: boolean;
};

export const seedReplyVoice = ({ seed, isOn }: Params): void => {
  useAppStore.setState((state) => ({
    voiceReplyVoices: { isSupported: true, voices: VOICES[seed] },
    settings: {
      ...state.settings,
      [SETTING_VOICE_REPLY]: isOn ? 'true' : 'false',
      [SETTING_VOICE_REPLY_IN_CALLS]: seed === 'calls' ? 'true' : 'false',
    },
  }));
};
