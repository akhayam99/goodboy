import { Button } from '@goodboy/ui';
import type { AgentId } from '@goodboy/types';
import type { AgentTry } from './agentTriesOf';

type Props = {
  readonly tries: ReadonlyArray<AgentTry>;
  readonly onOpen: (agentId: AgentId) => void;
};

export const AgentTryLines = ({ tries, onOpen }: Props) => (
  <ul
    aria-label="Earlier tries"
    className="flex min-w-0 flex-col gap-1 border-l border-border-soft pl-3 text-meta text-faint-foreground"
  >
    {tries.map(({ key, text, agentId }) => (
      <li
        key={key}
        {...(agentId !== null && { 'data-agent-card': agentId })}
        className="flex min-w-0 flex-wrap items-baseline gap-x-tight"
      >
        <span className="min-w-0 wrap-anywhere">{text}</span>
        {agentId === null ? null : (
          <Button variant="fact" size="xs" isFlush onClick={() => onOpen(agentId)}>
            Open that try
          </Button>
        )}
      </li>
    ))}
  </ul>
);
