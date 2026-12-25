import { useEffect } from 'react';
import type { PendingConfirm } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { askQuestionOf } from '../../askQuestionOf';
import { heldWatchCountOf } from '../../watch/heldWatchCountOf';
import { ActGlyph } from '../ActGlyph';
import { ConfirmAsk } from '../ConfirmAsk';
import { MoreWaiting } from './MoreWaiting';

type Props = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly confirm: PendingConfirm;
  readonly isInList: boolean;
  readonly ports: VoicePorts;
};

export const ConfirmMessage = ({ planId, stepIndex, confirm, isInList, ports }: Props) => {
  const held = useAppStore((state) => heldWatchCountOf({ state, now: Date.now() }));
  useEffect(() => {
    useAppStore.getState().renewConfirmWait({ planId, stepIndex });
  }, [planId, stepIndex]);
  return (
    <li
      data-voice-card="message"
      data-voice-confirm=""
      className="flex min-w-0 items-start gap-tight text-prose"
    >
      {isInList ? <ActGlyph status="needs" /> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-tight">
        <ConfirmAsk
          planId={planId}
          stepIndex={stepIndex}
          question={askQuestionOf({ pending: confirm })}
          verb={confirm.verb}
          reason={confirm.reason}
          ports={ports}
        />
        <MoreWaiting count={held} />
      </div>
    </li>
  );
};
