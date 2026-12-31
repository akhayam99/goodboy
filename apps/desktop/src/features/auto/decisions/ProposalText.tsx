import { useState } from 'react';
import { Disclosure, ScrollFade } from '@goodboy/ui';
import { DecisionSteps } from '../../decisions/decisionSurfaces';
import { PROPOSAL_STEPS_SHOWN } from '../chat/PROPOSAL_STEPS_SHOWN';
import type { ProposalWords } from '../chat/proposalWordsOf';

type Props = {
  readonly words: ProposalWords;
  readonly note?: string | null;
};

export const ProposalText = ({ words, note }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const { goal, steps, brief } = words;
  const hiddenCount = Math.max(0, steps.length - PROPOSAL_STEPS_SHOWN);
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <p className="text-foreground">{goal}</p>
      {steps.length === 0 ? null : (
        <div className="flex min-w-0 flex-col gap-1">
          <DecisionSteps
            steps={steps.slice(0, PROPOSAL_STEPS_SHOWN).map((title) => ({ title, note: null }))}
          />
          {hiddenCount === 0 ? null : (
            <p className="text-meta text-faint-foreground">
              {hiddenCount === 1 ? '1 more step' : `${hiddenCount} more steps`}
            </p>
          )}
        </div>
      )}
      {note === undefined ? null : <p>{note}</p>}
      {brief === null ? null : (
        <Disclosure
          label={isOpen ? 'Hide the full brief' : 'Show the full brief'}
          isOpen={isOpen}
          onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
        >
          <ScrollFade className="max-h-64" isPageScroller={false} isKeyScrolled fadeSize="h-6">
            <p className="whitespace-pre-wrap wrap-anywhere text-muted-foreground">{brief}</p>
          </ScrollFade>
        </Disclosure>
      )}
    </div>
  );
};
