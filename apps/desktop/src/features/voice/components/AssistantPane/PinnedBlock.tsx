import { useMemo } from 'react';
import type { PendingClarify } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { riskOf } from '../../../commands/riskOf';
import { useAppStore } from '../../../../store';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { heldWatchCountOf } from '../../watch/heldWatchCountOf';
import { openChoiceOf } from '../../openChoiceOf';
import { ClarifyBlock } from '../VoicePage/ClarifyBlock';
import { ConfirmCard } from '../VoicePage/ConfirmCard';
import { MoreWaiting } from './MoreWaiting';

type Props = {
  readonly ports: VoicePorts;
};

export const PinnedBlock = ({ ports }: Props) => {
  const planId = useAppStore((state) =>
    state.voicePlan?.status === 'needs' ? state.voicePlan.id : null,
  );
  const step = useAppStore((state) =>
    state.voicePlan?.status === 'needs'
      ? state.voicePlan.steps.find((candidate) => candidate.status === 'needs')
      : undefined,
  );
  const latestId = useAppStore((state) => state.voiceTurnIds[0]);
  const latest = useAppStore((state) =>
    latestId === undefined ? undefined : state.voiceTurns[latestId],
  );
  const open = useMemo(
    () => (latest === undefined ? null : openChoiceOf({ items: latest.items })),
    [latest],
  );
  const choice = useMemo<PendingClarify | null>(
    () =>
      open === null
        ? null
        : {
            kind: 'clarify',
            question: open.choice.question,
            argName: 'choice',
            candidates: open.choice.options.map((option) => ({
              label: option,
              detail: null,
              value: option,
            })),
          },
    [open],
  );
  const held = useAppStore((state) => heldWatchCountOf({ state, now: Date.now() }));
  const isSpoken = isSpokenControlOn({ commands: ports.commands });
  const pending = step?.pending ?? null;
  const command = ports.commands.find((candidate) => candidate.id === step?.commandId);
  if (planId !== null && step !== undefined && pending?.kind === 'confirm') {
    return (
      <div
        data-voice-card="pinned"
        className="flex min-w-0 flex-col gap-default px-default pt-default"
      >
        <ConfirmCard
          planId={planId}
          stepIndex={step.index}
          confirm={pending}
          title={`Step ${step.index + 1} waits for your yes`}
          isStrict={command !== undefined && riskOf({ command }) === 'confirm'}
          isSpoken={isSpoken}
          shouldTakeFocus={false}
          onConfirm={() =>
            void useAppStore.getState().confirmStep({ planId, stepIndex: step.index })
          }
          onCancel={() => void useAppStore.getState().cancelPlan({ planId })}
        />
        <MoreWaiting count={held} />
      </div>
    );
  }
  if (planId !== null && step !== undefined && pending?.kind === 'clarify') {
    return (
      <div
        data-voice-card="pinned"
        className="flex min-w-0 flex-col gap-default px-default pt-default"
      >
        <ClarifyBlock
          clarify={pending}
          isSpoken={isSpoken}
          shouldTakeFocus={false}
          onPick={(candidateIndex) =>
            void useAppStore
              .getState()
              .pickCandidate({ planId, stepIndex: step.index, candidateIndex })
          }
        />
        <MoreWaiting count={held} />
      </div>
    );
  }
  if (latest !== undefined && choice !== null) {
    return (
      <div data-voice-card="pinned" className="flex min-w-0 flex-col px-default pt-default">
        <ClarifyBlock
          clarify={choice}
          isSpoken={isSpoken}
          shouldTakeFocus={false}
          onPick={(optionIndex) =>
            void useAppStore.getState().pickTurnChoice({ turnId: latest.id, optionIndex, ports })
          }
        />
      </div>
    );
  }
  return null;
};
