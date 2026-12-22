import { Kbd, SelectableRow } from '@goodboy/ui';
import type { PendingClarify } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { pickHintOf } from '../../pickHintOf';
import { heldWatchCountOf } from '../../watch/heldWatchCountOf';
import { MoreWaiting } from './MoreWaiting';

type Props = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly clarify: PendingClarify;
  readonly ports: VoicePorts;
};

export const ClarifyMessage = ({ planId, stepIndex, clarify, ports }: Props) => {
  const held = useAppStore((state) => heldWatchCountOf({ state, now: Date.now() }));
  const isSpoken = isSpokenControlOn({ commands: ports.commands });
  return (
    <li
      data-voice-card="message"
      data-voice-clarify=""
      className="flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default"
    >
      <p className="text-prose text-foreground">{clarify.question}</p>
      <div role="listbox" aria-label={clarify.question} className="flex min-w-0 flex-col">
        {clarify.candidates.map((candidate, index) => (
          <SelectableRow
            key={`${candidate.label}-${index}`}
            selected={false}
            role="option"
            ariaSelected={false}
            onClick={() =>
              void useAppStore
                .getState()
                .pickCandidate({ planId, stepIndex, candidateIndex: index })
            }
            className="h-10 min-w-0 items-center gap-tight px-2"
          >
            <Kbd look="cap">{index + 1}</Kbd>
            <span className="min-w-0 flex-1 truncate text-ui text-foreground">
              {candidate.label}
            </span>
            {candidate.detail === null ? null : (
              <span className="shrink-0 text-meta text-muted-foreground">{candidate.detail}</span>
            )}
          </SelectableRow>
        ))}
      </div>
      {(clarify.more ?? 0) > 0 ? (
        <p className="text-meta text-muted-foreground">{`${clarify.more} more in Search or run`}</p>
      ) : null}
      <p className="text-meta text-faint-foreground">
        {pickHintOf({ count: clarify.candidates.length, isSpoken })}
      </p>
      <MoreWaiting count={held} />
    </li>
  );
};
