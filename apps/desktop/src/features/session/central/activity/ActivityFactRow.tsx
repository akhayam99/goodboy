import type { SpineFact } from '../../timeline/sessionSpineTypes';
import { ActivityDetails } from './ActivityDetails';
import { ActivityParts } from './ActivityParts';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly fact: SpineFact;
  readonly onFocusAgent: (params: FocusParams) => void;
};

export const ActivityFactRow = ({ fact, onFocusAgent }: Props) => (
  <span className="flex min-w-0 flex-col gap-1">
    <span className="min-w-0">
      <ActivityParts parts={fact.parts} onFocusAgent={onFocusAgent} />
    </span>
    <ActivityDetails details={fact.details} />
  </span>
);
