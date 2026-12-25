import type { VoicePorts } from '../../../commands/voicePorts';
import { ActionRow } from './ActionRow';

type Props = {
  readonly turnId: string;
  readonly stepIndexes: ReadonlyArray<number>;
  readonly ports: VoicePorts;
};

export const ActionList = ({ turnId, stepIndexes, ports }: Props) => (
  <ol className="flex min-w-0 flex-col gap-tight">
    {stepIndexes.map((stepIndex) => (
      <ActionRow
        key={stepIndex}
        turnId={turnId}
        stepIndex={stepIndex}
        isInList={stepIndexes.length > 1}
        ports={ports}
      />
    ))}
  </ol>
);
