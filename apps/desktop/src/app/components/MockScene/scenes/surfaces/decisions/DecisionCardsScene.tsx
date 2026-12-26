import { ScrollFade } from '@goodboy/ui';
import { DecisionDeskContext } from '../../../../../../features/decisions/decisionDeskContext';
import { DecisionLine } from '../../../../../../features/decisions/components/DecisionLine';
import { DecisionWaiting } from '../../../../../../features/decisions/components/DecisionWaiting';
import { useDecisionDesk } from '../../../../../../features/decisions/hooks/useDecisionDesk';
import { DecisionSampleCard } from './DecisionSampleCard';
import { DECISION_SAMPLES } from './decisionSamples';

type Props = {
  readonly isNarrow?: boolean;
};

export const DecisionCardsScene = ({ isNarrow = false }: Props) => {
  const desk = useDecisionDesk();
  return (
    <DecisionDeskContext.Provider value={desk}>
      <ScrollFade className="h-screen bg-background">
        <main className={isNarrow ? 'w-90 p-default' : 'mx-auto max-w-5xl p-inset'}>
          <div className={isNarrow ? 'flex flex-col gap-inset' : 'grid grid-cols-2 gap-inset'}>
            {DECISION_SAMPLES.map((sample) => (
              <DecisionSampleCard key={sample.id} sample={sample} />
            ))}
            <div className="flex min-w-0 flex-col">
              <DecisionLine
                id="answered"
                kind="done"
                text="What makes two webhooks the same event?"
                answer="The event id of the processor"
                body="The Lead asked before it planned the fix."
              />
              <DecisionLine
                id="declined"
                kind="declined"
                text="Not opened yet,"
                note="the branch is ready"
              />
              <DecisionLine
                id="hold"
                kind="reading"
                text="Plan 1 is on hold."
                note="The Lead reads your message"
              />
              <DecisionLine id="gone" kind="gone" text="Plan 1" note="replaced by plan 2" />
              <DecisionWaiting
                id="waits"
                question="When does a delivery count as stuck?"
                look="page"
                onChoose={() => undefined}
              />
            </div>
          </div>
        </main>
      </ScrollFade>
    </DecisionDeskContext.Provider>
  );
};
