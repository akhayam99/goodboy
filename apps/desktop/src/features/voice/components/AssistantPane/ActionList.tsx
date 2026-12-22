import type { VoicePorts } from '../../../commands/voicePorts';
import { ActionRow } from './ActionRow';

type Props = {
  readonly turnId: string;
  readonly stepIndexes: ReadonlyArray<number>;
  readonly ports: VoicePorts;
};

export const ActionList = ({ turnId, stepIndexes, ports }: Props) => (
  <ol className="flex min-w-0 flex-col rounded-lg bg-subtle px-default py-1">
    {stepIndexes.map((stepIndex) => (
      <ActionRow key={stepIndex} turnId={turnId} stepIndex={stepIndex} ports={ports} />
    ))}
  </ol>
);
