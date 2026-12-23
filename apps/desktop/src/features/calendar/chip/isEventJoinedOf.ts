import type { CallQuiet } from '../../notifications/away/heldDuringCall';

type Params = {
  readonly quiet: CallQuiet | null;
  readonly eventId: string | null;
};

export const isEventJoinedOf = ({ quiet, eventId }: Params): boolean =>
  eventId !== null && quiet !== null && quiet.eventId === eventId;
