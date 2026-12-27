import { CardRequestMarks } from './CardRequestMarks';
import type { CardRequests } from './cardRequestsOf';
import { SessionSignal } from './SessionSignal';

type Props = {
  readonly requests: CardRequests;
  readonly onOpen: () => void;
};

export const CardRequestsButton = ({ requests, onOpen }: Props) => (
  <SessionSignal label={requests.label} onPress={onOpen}>
    <CardRequestMarks requests={requests} />
  </SessionSignal>
);
