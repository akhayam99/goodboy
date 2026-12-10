import { useEffect, useRef } from 'react';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useIsWindowFocused } from '../../../../../shared/hooks/useIsWindowFocused';
import { useToast } from '../../../../../shared/components/Toast';
import type { ToastAction } from '../../../../../shared/components/Toast';
import { formatClock } from '../../../../../shared/utils/time/formatClock';
import { isMainWindow } from '../../../../workspace/window';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { useAwayAlertsStore } from '../../../../notifications/away/awayAlertsStore';
import { joinCall } from '../../../joinCall';
import { openCalendarEvent } from '../../../openCalendarEvent';
import { applyCallNotice } from '../../applyCallNotice';
import { applyChipInput } from '../../applyChipInput';
import { calendarNoticeOf } from '../../calendarNoticeOf';
import { callChipCommands } from '../../callChipCommands';
import { useCallChipStore } from '../../callChipStore';
import type { ChipCall } from '../../callChipTypes';
import { useCallNoticeStore } from '../../callNoticeStore';
import type { CallNotice } from '../../callNoticeTypes';
import { reportChipError } from '../../reportChipError';

const SNOOZE_MS = 5 * 60_000;
const TICK_MS = 1_000;

const JOIN = actionButtonLookOf({ verb: 'Join call', variant: 'primary' });
const OPEN_LINK = actionButtonLookOf({ verb: 'Open link', variant: 'primary' });
const SNOOZE = actionButtonLookOf({ verb: 'Remind me in 5m', variant: 'ghost' });
const OPEN_EVENT = actionButtonLookOf({ verb: 'Open event', variant: 'secondary' });

type CallParams = {
  readonly call: ChipCall;
};

type ShowToast = ReturnType<typeof useToast>['showToast'];

type SnoozeParams = CallParams & {
  readonly showToast: ShowToast;
};

const dropNotice = ({ call }: CallParams): void => {
  applyCallNotice({ input: { kind: 'drop', callId: call.id } });
  const chip = useCallChipStore.getState().state;
  if (chip.kind !== 'hidden' && chip.call.id === call.id) {
    applyChipInput({ input: { kind: 'hide' }, now: Date.now() });
  }
};

const joinNotice = async ({ call, phase }: CallNotice): Promise<void> => {
  const { link } = call;
  if (link === null) {
    return;
  }
  if (phase !== 'check-link' && !call.isLinkTrusted) {
    applyCallNotice({ input: { kind: 'check', callId: call.id } });
    return;
  }
  if (await joinCall({ link })) {
    applyCallNotice({ input: { kind: 'drop', callId: call.id } });
    applyChipInput({ input: { kind: 'joined', call }, now: Date.now() });
  }
};

const snoozeNotice = async ({ call, showToast }: SnoozeParams): Promise<void> => {
  const at = Date.now() + SNOOZE_MS;
  const isArmed = await callChipCommands.snooze({ eventId: call.id, at });
  if (!isArmed) {
    throw new Error('This call is no longer on your calendar.');
  }
  applyCallNotice({ input: { kind: 'drop', callId: call.id } });
  applyChipInput({ input: { kind: 'snoozed', eventId: call.id, until: at }, now: Date.now() });
  showToast({
    kind: 'success',
    title: 'Reminder set',
    message: `${call.title} at ${formatClock({ at })}`,
    dedupeKey: `snoozed:${call.id}:${at}`,
  });
};

type AsyncParams = {
  readonly title: string;
  readonly work: Promise<void>;
};

const reportAsync = ({ title, work }: AsyncParams): void => {
  work.catch((error: unknown) => reportChipError({ title, error }));
};

type ActionsParams = {
  readonly notice: CallNotice;
  readonly canJoin: boolean;
  readonly showToast: ShowToast;
};

type ActionPair = {
  readonly action: ToastAction;
  readonly secondaryAction?: ToastAction;
};

const noticeActionsOf = ({ notice, canJoin, showToast }: ActionsParams): ActionPair => {
  const { call, phase } = notice;
  if (!canJoin) {
    return {
      action: {
        label: 'Open event',
        variant: OPEN_EVENT.variant,
        intent: OPEN_EVENT.intent,
        onClick: () =>
          reportAsync({
            title: "Couldn't open the event",
            work: openCalendarEvent({ eventId: call.id }),
          }),
      },
    };
  }
  const isLinkCheck = phase === 'check-link';
  const look = isLinkCheck ? OPEN_LINK : JOIN;
  return {
    action: {
      label: isLinkCheck ? 'Open link' : 'Join call',
      variant: look.variant,
      intent: look.intent,
      isKeptOpen: !isLinkCheck && !call.isLinkTrusted,
      onClick: () => reportAsync({ title: "Couldn't join the call", work: joinNotice(notice) }),
    },
    ...(isLinkCheck
      ? {}
      : {
          secondaryAction: {
            label: 'Remind me in 5m',
            variant: SNOOZE.variant,
            intent: SNOOZE.intent,
            isKeptOpen: true,
            onClick: () =>
              reportAsync({
                title: "Couldn't snooze the call",
                work: snoozeNotice({ call, showToast }),
              }),
          },
        }),
  };
};

type Params = Record<never, never>;

export const useCalendarNotices = ({}: Params): void => {
  const { showToast, showCalendarNotice, removeCalendarNotice } = useToast();
  const notices = useCallNoticeStore((state) => state.notices);
  const chip = useCallChipStore((state) => state.state);
  const isFocused = useIsWindowFocused();
  const isChipOn = useAwayAlertsStore((state) => state.isCallChipOn);
  const now = useNow(TICK_MS);
  const shown = useRef<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (
      chip.kind === 'hidden' ||
      chip.kind === 'soon' ||
      chip.kind === 'countdown' ||
      chip.kind === 'check-link'
    ) {
      return;
    }
    applyCallNotice({ input: { kind: 'drop', callId: chip.call.id } });
  }, [chip]);

  useEffect(() => {
    applyCallNotice({ input: { kind: 'expire', now: Date.now() } });
  }, [now]);

  useEffect(() => {
    const wanted = isMainWindow() && isFocused && isChipOn ? notices : [];
    const next = new Set<string>();
    for (const notice of wanted) {
      const lines = calendarNoticeOf({ notice, now });
      next.add(lines.key);
      const actions = noticeActionsOf({ notice, canJoin: lines.canJoin, showToast });
      showCalendarNotice({
        key: lines.key,
        at: lines.at,
        title: lines.title,
        message: lines.message,
        context: lines.context,
        ...actions,
        onDismiss: () => dropNotice({ call: notice.call }),
      });
    }
    for (const key of shown.current) {
      if (!next.has(key)) {
        removeCalendarNotice({ key });
      }
    }
    shown.current = next;
  }, [notices, isFocused, isChipOn, now, showToast, showCalendarNotice, removeCalendarNotice]);

  useEffect(
    () => () => {
      for (const key of shown.current) {
        removeCalendarNotice({ key });
      }
    },
    [removeCalendarNotice],
  );
};
