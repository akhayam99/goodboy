import type { ReplyNote } from '../../../../../../features/voice/reply/replyTypes';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { voiceWorkspaceOf } from '../../../../../../features/voice/voiceWorkspaceOf';
import { useAppStore } from '../../../../../../store';
import { seedReplyVoice } from './replyVoiceSeeds';
import { VOICE_CARD_VIEWS } from './voiceCardViews';

type Params = {
  readonly note: ReplyNote;
};

export const seedReplyNote = ({ note }: Params): void => {
  const { id, markdown } = VOICE_CARD_VIEWS.answer;
  const said = 'which sessions need me';
  seedReplyVoice({ seed: 'ready', isOn: true });
  const turn = turnEntryOf({
    id,
    said,
    source: 'voice',
    languages: ['en'],
    outcome: 'Answered',
    status: 'done',
    steps: [],
    items: [{ kind: 'answer', markdown, refs: [], asOf: null }],
    workspaceId: voiceWorkspaceOf({ state: useAppStore.getState() }),
    createdAt: '2026-12-27T10:00:00.000Z',
  });
  useAppStore.setState((state) => ({
    voiceTurns: { ...state.voiceTurns, [id]: turn },
    voiceTurnIds: [id],
    voiceHeard: {
      id,
      captureId: null,
      said,
      pendingWords: '',
      source: 'voice',
      language: 'en',
      verdict: 'planned',
      error: null,
    },
    voiceReplyNote: { key: `answer:${id}`, note },
  }));
};
