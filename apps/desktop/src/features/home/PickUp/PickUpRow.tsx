import { InlineMarkdown, TruncatedText } from '@goodboy/ui';
import { distinctTasks } from '../../../shared/utils/distinctTasks';
import { plainText } from '../../../shared/utils/plainText';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { sessionRowTitle } from '../../../shared/utils/sessionTitle';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { CardRequestMarks, useCardRequests } from '../../workspace/cardSurfaces';
import { HomeRow } from '../Behind/HomeRow';
import type { PickUpRowItem } from '../hooks/usePickUp';
import { pickUpStateOf } from '../model/pickUpStateOf';
import { openSessionPlace } from '../openSessionPlace';
import { PickUpState } from './PickUpState';

type Props = {
  readonly item: PickUpRowItem;
};

export const PickUpRow = ({ item }: Props) => {
  const { session, info, age, line } = item;
  const sessionId = session.id;
  const links = useAppStore((state) => state.sessionExternalTasks[sessionId] ?? EMPTY_ARRAY);
  const requests = useCardRequests({ sessionId, info });
  const state = pickUpStateOf({ info });
  const tasks = distinctTasks({ tasks: links }).map((entry) => entry.task);
  const { keys, title } = sessionRowTitle({ session, tasks });
  const name = [...keys, plainText({ text: title })].join(' ');
  const label = [
    `Open ${name}`,
    ...(requests === null ? [] : [requests.names]),
    ...(state === null ? [] : [sentenceCase({ text: state.label })]),
  ].join(', ');
  return (
    <HomeRow
      isTall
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
      label={label}
      onOpen={() => openSessionPlace({ sessionId })}
      aside={
        <span className="flex items-center gap-default">
          {requests === null ? null : <CardRequestMarks requests={requests} />}
          {state === null ? null : (
            <PickUpState state={state} hasIcon={requests === null || info.stage === 'running'} />
          )}
          <span className="min-w-14 text-right whitespace-nowrap">{age}</span>
        </span>
      }
    />
  );
};
