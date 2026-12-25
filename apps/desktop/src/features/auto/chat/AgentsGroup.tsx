import type { ReactNode } from 'react';
import { FoldLine } from '@goodboy/ui';
import type { InsertionLeadLine, InsertionReply } from '../../../shared/types/transcriptInsertion';
import { DecisionMark } from '../../decisions/decisionSurfaces';
import { AgentsGroupHead, type AgentsGroupHeadFacts } from './AgentsGroupHead';
import { AutoCardLead } from './AutoCardLead';
import { AutoCardReply } from './AutoCardReply';
import { useGroupFold } from './hooks/useGroupFold';

type Props = {
  readonly label: string;
  readonly head: AgentsGroupHeadFacts | null;
  readonly past: string;
  readonly detail: string;
  readonly isStopped: boolean;
  readonly isFoldable: boolean;
  readonly isOpenAtStart: boolean;
  readonly replies: ReadonlyArray<InsertionReply>;
  readonly leadLines: ReadonlyArray<InsertionLeadLine>;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
  readonly children: ReactNode;
};

export const AgentsGroup = ({
  label,
  head,
  past,
  detail,
  isStopped,
  isFoldable,
  isOpenAtStart,
  replies,
  leadLines,
  dataAttributes,
  children,
}: Props) => {
  const { groupRef, look, toggle } = useGroupFold({ isFoldable, isOpenAtStart });
  return (
    <section
      ref={groupRef}
      role="group"
      aria-label={label}
      data-agents-group={look}
      {...dataAttributes}
      className="@container/agents flex min-w-0 flex-col gap-tight"
    >
      {replies.map((reply) => (
        <AutoCardReply key={reply.key} reply={reply} />
      ))}
      {look === 'whole' ? (
        <>
          {head === null ? null : <AgentsGroupHead {...head} />}
          {children}
        </>
      ) : (
        <FoldLine
          glyph={<DecisionMark kind={isStopped ? 'gone' : 'done'} />}
          dataAttributes={{ 'data-agents-fold': '' }}
          isOpen={look === 'opened'}
          isBodyFlush
          onSelect={toggle}
          body={
            <div className="flex min-w-0 flex-col gap-default py-1">
              {leadLines.length === 0 ? null : <AutoCardLead lines={leadLines} />}
              {children}
            </div>
          }
        >
          <span className="text-foreground">{past}</span>
          <span className="text-faint-foreground">{` ${detail}`}</span>
        </FoldLine>
      )}
    </section>
  );
};
