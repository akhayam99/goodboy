import { StatusMark } from '@goodboy/ui';
import { attentionMarkOf } from '../../session/attentionMarkOf';
import { formatSpan } from '../../../shared/utils/time/formatSpan';
import { HomeRow } from '../HomeRow';
import type { WaitingItem } from '../model/waitingOf';

type PullParams = {
  readonly item: WaitingItem;
};

type Props = {
  readonly item: WaitingItem;
  readonly now: number;
  readonly onPull: (params: PullParams) => void;
};

export const QueueRow = ({ item, now, onPull }: Props) => (
  <HomeRow
    lead={<StatusMark mark={attentionMarkOf({ reason: item.reason })} />}
    title={item.headline}
    meta={<span className="min-w-0 truncate">{item.title}</span>}
    label={`Show ${item.headline}, ${item.title}`}
    onOpen={() => onPull({ item })}
    aside={formatSpan({ from: item.since, to: now })}
  />
);
