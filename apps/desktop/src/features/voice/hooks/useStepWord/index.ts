import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { riskOf } from '../../../commands/riskOf';
import type { VoicePorts } from '../../../commands/voicePorts';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { phraseLanguageOf } from '../../phraseLanguageOf';
import { refusalLineOf } from '../../refusalLineOf';
import { wordToSayOf } from '../../wordToSayOf';

type Params = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly verb: string;
  readonly ports: VoicePorts;
};

export type StepWord = {
  readonly word: string | null;
  readonly refusal: string | null;
};

export const useStepWord = ({ planId, stepIndex, verb, ports }: Params): StepWord =>
  useAppStore(
    useShallow((state): StepWord => {
      const plan = state.voicePlan?.id === planId ? state.voicePlan : null;
      const isListening = state.voiceListening !== null;
      const isTalking =
        (isListening || plan?.source === 'voice') &&
        isSpokenControlOn({ commands: ports.commands });
      const commandId = plan?.steps[stepIndex]?.commandId;
      const command = ports.commands.find((candidate) => candidate.id === commandId);
      const word = wordToSayOf({
        verb,
        language:
          plan === null
            ? null
            : phraseLanguageOf({
                state,
                turnId: planId,
                said: plan.utterance,
                language: plan.language,
              }),
        isStrict: command === undefined || riskOf({ command }) === 'confirm',
        isListening,
      });
      const wait = state.voiceConfirmWait;
      const isOwnWait = wait?.planId === planId && wait.stepIndex === stepIndex;
      const refusal =
        isOwnWait && wait.refusedWord !== null
          ? refusalLineOf({
              refusedWord: wait.refusedWord,
              word,
              isCutOff: wait.isCutOff,
              isTalking,
            })
          : null;
      return { word: isTalking ? word : null, refusal };
    }),
  );
