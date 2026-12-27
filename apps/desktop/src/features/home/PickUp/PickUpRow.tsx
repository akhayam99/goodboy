import { cn, ICON_SIZE, InlineMarkdown, tintClasses, TruncatedText } from '@goodboy/ui';
import { distinctTasks } from '../../../shared/utils/distinctTasks';
import { plainText } from '../../../shared/utils/plainText';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { sessionRowTitle } from '../../../shared/utils/sessionTitle';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { describeSessionStage } from '../../session/session-stage';
import { CardRequestMarks, useCardRequests } from '../../workspace/cardSurfaces';
import { HomeRow } from '../Behind/HomeRow';
import type { PickUpRowItem } from '../hooks/usePickUp';
import { openSessionPlace } from '../openSessionPlace';

type Props = {
  readonly item: PickUpRowItem;
};

export const PickUpRow = ({ item }: Props) => {
  const { session, info, age, line } = item;
  const sessionId = session.id;
  const links = useAppStore((state) => state.sessionExternalTasks[sessionId] ?? EMPTY_ARRAY);
  const requests = useCardRequests({ sessionId, info });
  const { icon: Icon, label, tone } = describeSessionStage(info);
  const tasks = distinctTasks({ tasks: links }).map((entry) => entry.task);
  const { keys, title } = sessionRowTitle({ session, tasks });
  const name = [...keys, plainText({ text: title })].join(' ');
  const word = sentenceCase({ text: label });
  const ink = tone === 'neutral' ? 'text-muted-foreground' : tintClasses(tone).text;
  return (
    <HomeRow
      lead={<Icon size={ICON_SIZE.row} aria-hidden className={ink} />}
      title={
        <>
          {keys.length === 0 ? null : (
            <span className="text-code text-muted-foreground">{`${keys.join(' ')} `}</span>
          )}
          <InlineMarkdown text={title} />
        </>
      }
      titleTooltip={name}
      meta={
        line.status === 'known' && line.text === null ? null : (
          <TruncatedText data-pick-up-line={line.status} className="min-w-0">
            {line.status === 'reading' ? '\u00a0' : line.text}
          </TruncatedText>
        )
      }
      label={`Open ${name}, ${word}`}
      onOpen={() => openSessionPlace({ sessionId })}
      aside={
        <span className="flex items-center gap-default">
          {requests === null ? null : <CardRequestMarks requests={requests} />}
          <span className={cn('whitespace-nowrap', ink)}>{word}</span>
          <span className="min-w-14 text-right whitespace-nowrap">{age}</span>
        </span>
      }
    />
  );
};
