import { useState, type ReactNode } from 'react';
import { Bot, CircleCheck } from '@goodboy/ui/icons';
import { ICON_SIZE, Markdown } from '@goodboy/ui';
import type { OpenQuestion } from '@goodboy/types';
import { formatAge } from '../../../../shared/utils/time/formatAge';

import { TranscriptDisclosure } from '../TranscriptDisclosure';
import { TranscriptRowHeader } from '../TranscriptRowHeader';
import { useNow } from '../../../../shared/hooks/useNow';
import { AttributionLine } from '../../../../shared/components/AttributionLine';
import type { Attribution } from '../../utils/attributionOf';

type Props = {
  readonly question: OpenQuestion;
  readonly answeredByName?: string | null;
  readonly attribution?: Attribution | null;
  readonly followUp?: ReactNode;
};

const RESOLVED_BY_AGENT = '[resolved by agent]';

const agentAnsweredLabel = ({ name }: { readonly name: string | null }): string =>
  name === null || name.trim() === '' ? 'Agent answered:' : `${name} answered for you:`;

export const AnsweredCard = ({
  question,
  answeredByName = null,
  attribution = null,
  followUp = null,
}: Props) => {
  const now = useNow(30_000);
  const resolvedByAgent = question.userAnswer === RESOLVED_BY_AGENT;
  const answeredByAgent = resolvedByAgent || question.answerSource === 'agent';
  const [open, setOpen] = useState(followUp !== null);
  const answeredAt = question.answeredAt ?? question.createdAt;
  const tone = 'neutral';
  const recordWord = answeredByAgent ? 'Answered' : 'You answered';

  return (
    <TranscriptDisclosure
      tone={tone}
      open={open}
      bodyClassName="gap-4 pl-2 pr-2 pb-2"
      header={
        <TranscriptRowHeader
          grouped
          tone={tone}
          icon={
            answeredByAgent ? (
              <Bot size={ICON_SIZE.row} aria-hidden />
            ) : (
              <CircleCheck size={ICON_SIZE.row} aria-hidden />
            )
          }
          eyebrow={recordWord}
          {...(!open && {
            preview: resolvedByAgent ? question.text : (question.userAnswer ?? question.text),
          })}
          meta={formatAge({ from: answeredAt, now })}
          open={open}
          onToggle={() => setOpen((value) => !value)}
        />
      }
    >
      <Markdown text={question.text} className="min-w-0 break-words font-medium" />
      {resolvedByAgent ? (
        <p className="text-meta text-muted-foreground">resolved by agent</p>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-chip text-muted-foreground">
            {answeredByAgent ? agentAnsweredLabel({ name: answeredByName }) : 'You answered:'}
          </span>
          <Markdown text={question.userAnswer ?? ''} className="break-words" />
          {attribution === null ? null : (
            <AttributionLine
              provider={attribution.provider}
              label={attribution.label}
              hover={attribution.hover}
            />
          )}
          {followUp}
        </div>
      )}
    </TranscriptDisclosure>
  );
};
