import { Fragment } from 'react';
import type { SpinePart } from '../../timeline/sessionSpineTypes';
import { ActivityAgentLink } from './ActivityAgentLink';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly parts: ReadonlyArray<SpinePart>;
  readonly onFocusAgent: (params: FocusParams) => void;
};

export const ActivityParts = ({ parts, onFocusAgent }: Props) => (
  <>
    {parts.map((part, index) => (
      <Fragment key={`${index}:${part.kind}`}>
        {part.kind === 'agent' ? (
          <ActivityAgentLink part={part} onFocusAgent={onFocusAgent} />
        ) : (
          part.text
        )}
      </Fragment>
    ))}
  </>
);
