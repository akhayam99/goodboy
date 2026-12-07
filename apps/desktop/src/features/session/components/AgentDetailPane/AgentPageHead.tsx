import type { ReactNode } from 'react';
import { PaneTitleRow } from '@goodboy/ui';
import type { Agent } from '@goodboy/types';
import { agentHeadMetaOf } from './agentHeadMetaOf';

type Props = {
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly badge: ReactNode;
  readonly actions: ReactNode;
  readonly origin?: ReactNode;
};

type MetaParams = {
  readonly text: string | null;
  readonly origin: ReactNode;
};

const metaWithOriginOf = ({ text, origin }: MetaParams): ReactNode => {
  if (origin == null) {
    return text;
  }
  return (
    <span data-head-meta-origin="" className="flex min-w-0 items-center gap-2">
      {text === null ? null : (
        <>
          <span className="min-w-0 shrink truncate">{text}</span>
          <span aria-hidden className="shrink-0 text-faint-foreground">
            ·
          </span>
        </>
      )}
      {origin}
    </span>
  );
};

export const AgentPageHead = ({ agent, title, badge, actions, origin }: Props) => (
  <PaneTitleRow
    rowTestId="agent-header-title-row"
    title={title}
    badge={badge}
    meta={metaWithOriginOf({ text: agentHeadMetaOf({ agent }), origin })}
    actions={actions}
  />
);
