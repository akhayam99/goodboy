import { cn, ICON_SIZE } from '@goodboy/ui';
import { pullRequestStateToneOf } from '../../../branch/pullRequestStateToneOf';
import type { CardRequests } from './cardRequestsOf';
import { SessionSignal } from './SessionSignal';

type Props = {
  readonly requests: CardRequests;
  readonly onOpen: () => void;
};

export const CardRequestsButton = ({ requests, onOpen }: Props) => (
  <SessionSignal label={requests.label} onPress={onOpen}>
    <span className="flex flex-wrap items-center gap-x-tight">
      {requests.shown.map(({ key, text, state }) => {
        const { icon: Icon, iconClass } = pullRequestStateToneOf({ state });
        return (
          <span
            key={key}
            data-request-state={state}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap"
          >
            <Icon size={ICON_SIZE.row} aria-hidden className={cn('shrink-0', iconClass)} />
            {state === 'draft' ? `${text} draft` : text}
          </span>
        );
      })}
      {requests.hiddenCount > 0 ? <span>{`+${requests.hiddenCount}`}</span> : null}
    </span>
  </SessionSignal>
);
