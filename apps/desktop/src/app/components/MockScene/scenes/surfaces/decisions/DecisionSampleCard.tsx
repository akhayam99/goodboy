import { DecisionAsk } from '../../../../../../features/decisions/components/DecisionAsk';
import { DecisionCommand } from '../../../../../../features/decisions/components/DecisionCommand';
import { DecisionSteps } from '../../../../../../features/decisions/components/DecisionSteps';
import type { DecisionSample } from './decisionSamples';

type Props = {
  readonly sample: DecisionSample;
};

export const DecisionSampleCard = ({ sample }: Props) => {
  const { command, steps, ...ask } = sample;
  return (
    <DecisionAsk {...ask} onAnswer={() => undefined}>
      {command === undefined ? null : <DecisionCommand command={command} />}
      {steps === undefined ? null : (
        <DecisionSteps steps={steps.map((title) => ({ title, note: null }))} />
      )}
    </DecisionAsk>
  );
};
