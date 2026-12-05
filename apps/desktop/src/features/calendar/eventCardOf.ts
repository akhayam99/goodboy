import type { WeekGridPhase, WeekGridReply } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';

export type EventCard = {
  readonly phase: WeekGridPhase;
  readonly reply: WeekGridReply;
  readonly stateLabel: string | null;
  readonly hasCallLink: boolean;
  readonly isJoinable: boolean;
};

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
};

type PhaseParams = Params;

type ReplyParams = {
  readonly event: CalendarEvent;
};

const MINUTE_MS = 60_000;
const SOON_MS = 10 * MINUTE_MS;

const eventPhaseOf = ({ event, now }: PhaseParams): WeekGridPhase => {
  if (event.end <= now) {
    return 'past';
  }
  if (event.start <= now) {
    return 'live';
  }
  return event.start - now <= SOON_MS ? 'soon' : 'future';
};

const replyOf = ({ event }: ReplyParams): WeekGridReply => {
  if (event.status === 'cancelled') {
    return 'cancelled';
  }
  const yours = event.attendees.find((guest) => guest.isYou);
  if (yours?.status === 'declined') {
    return 'declined';
  }
  if (yours?.status === 'pending') {
    return 'waiting';
  }
  if (yours?.status === 'tentative' || event.status === 'tentative') {
    return 'maybe';
  }
  return 'accepted';
};

type LabelParams = {
  readonly phase: WeekGridPhase;
  readonly reply: WeekGridReply;
  readonly event: CalendarEvent;
  readonly now: number;
};

const REPLY_LABELS = new Map<WeekGridReply, string>([
  ['cancelled', 'Cancelled'],
  ['declined', 'Declined'],
  ['waiting', 'Reply'],
  ['maybe', 'Maybe'],
]);

const startsInOf = ({ event, now }: Params): string =>
  `in ${Math.max(1, Math.ceil((event.start - now) / MINUTE_MS))} min`;

const stateLabelOf = ({ phase, reply, event, now }: LabelParams): string | null => {
  if (reply === 'cancelled' || reply === 'declined') {
    return REPLY_LABELS.get(reply) ?? null;
  }
  if (phase === 'past') {
    return null;
  }
  if (phase === 'live') {
    return 'Live';
  }
  if (phase === 'soon') {
    return startsInOf({ event, now });
  }
  return REPLY_LABELS.get(reply) ?? null;
};

export const eventCardOf = ({ event, now }: Params): EventCard => {
  const phase = eventPhaseOf({ event, now });
  const reply = replyOf({ event });
  const isDropped = reply === 'cancelled' || reply === 'declined';
  const hasCallLink = event.callLink !== null && phase !== 'past' && !isDropped;
  return {
    phase,
    reply,
    stateLabel: stateLabelOf({ phase, reply, event, now }),
    hasCallLink,
    isJoinable: hasCallLink && event.isCallLinkTrusted && (phase === 'live' || phase === 'soon'),
  };
};
