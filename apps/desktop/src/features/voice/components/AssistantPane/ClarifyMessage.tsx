import type { PendingClarify } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { heldWatchCountOf } from '../../watch/heldWatchCountOf';
import { ActGlyph } from '../ActGlyph';
import { ChoiceAsk } from '../ChoiceAsk';
import { MoreWaiting } from './MoreWaiting';

type Props = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly clarify: PendingClarify;
  readonly isInList: boolean;
  readonly ports: VoicePorts;
};

export const ClarifyMessage = ({ planId, stepIndex, clarify, isInList, ports }: Props) => {
  const held = useAppStore((state) => heldWatchCountOf({ state, now: Date.now() }));
  return (
    <li
      data-voice-card="message"
      data-voice-clarify=""
      className="flex min-w-0 items-start gap-tight text-prose"
    >
      {isInList ? <ActGlyph status="needs" /> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-tight">
        <ChoiceAsk
          turnId={planId}
          question={clarify.question}
          options={clarify.candidates}
          more={clarify.more ?? 0}
          ports={ports}
          onPick={({ index }) =>
            void useAppStore.getState().pickCandidate({ planId, stepIndex, candidateIndex: index })
          }
          onRefuse={() => void useAppStore.getState().refuseChoice()}
        />
        <MoreWaiting count={held} />
      </div>
    </li>
  );
};
