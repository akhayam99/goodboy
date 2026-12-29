import { ICON_SIZE } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { pullRequestStateToneOf } from '../../branch/pullRequestStateToneOf';
import type { WaitingItem } from '../model/waitingOf';
import { openAttention } from '../../session/openAttention';
import { HomeRow } from './HomeRow';

type Props = {
  readonly item: WaitingItem;
};

const { icon: Icon, iconClass } = pullRequestStateToneOf({ state: 'approved' });

export const ReadyRow = ({ item }: Props) => {
  const session = useAppStore((state) => sessionById(state.sessions, item.sessionId) ?? null);
  return (
    <HomeRow
      lead={<Icon size={ICON_SIZE.row} aria-hidden className={iconClass} />}
      title={`${item.headline.split(' ')[0] ?? ''} ${item.title}`}
      label={`Open ${item.title}, ready to merge`}
      onOpen={() => {
        if (session !== null) {
          void openAttention({ session, reason: item.reason });
        }
      }}
    />
  );
};
