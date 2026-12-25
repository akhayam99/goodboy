import { useAppStore } from '../../../../../../store';
import { VOICE_CARD_VIEWS } from './voiceCardViews';

type Params = {
  readonly isRefused: boolean;
};

export const talkToCard = ({ isRefused }: Params): void => {
  const { id, stepIndex, sentence, verb } = VOICE_CARD_VIEWS.confirm;
  useAppStore.setState({
    voiceListening: {
      token: 'scene-listen',
      windowLabel: 'main',
      listenId: 'scene-listen',
      state: 'listening',
      isAway: false,
      closedPhraseIds: [],
    },
    voicePlan: {
      id,
      utterance: 'mergia la 318 di payments-api',
      language: 'it',
      source: 'voice',
      status: 'needs',
      screen: { sessionId: null },
      steps: [
        {
          index: stepIndex,
          commandId: 'pullRequest.merge',
          raw: {},
          status: 'needs',
          describe: sentence,
          resolved: null,
          picked: {},
          pending: { kind: 'confirm', text: sentence, verb },
          isConfirmed: false,
          outcome: null,
          reason: null,
          undoId: null,
          inverse: null,
          seen: null,
        },
      ],
    },
    voiceConfirmWait: isRefused
      ? { planId: id, stepIndex, askedAt: Date.now(), refusedWord: 'sì', isCutOff: false }
      : null,
  });
};
