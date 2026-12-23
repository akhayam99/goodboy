import { useEffect, useRef } from 'react';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useIsWindowFocused } from '../../../../../shared/hooks/useIsWindowFocused';
import { useToast } from '../../../../../shared/components/Toast';
import type { ToastAction } from '../../../../../shared/components/Toast';
import { isMainWindow } from '../../../../workspace/window';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { useAwayAlertsStore } from '../../../../notifications/away/awayAlertsStore';
import { joinCall } from '../../../joinCall';
import { openCalendarEvent } from '../../../openCalendarEvent';
import { applyCallNotice } from '../../applyCallNotice';
import { applyChipInput } from '../../applyChipInput';
import { calendarAnnounceOf } from '../../calendarAnnounceOf';
import { joinNotice } from '../../joinNotice';
import { openEventNotice } from '../../openEventNotice';
import { calendarNoticeOf } from '../../calendarNoticeOf';
import { useCallChipStore } from '../../callChipStore';
import type { ChipCall } from '../../callChipTypes';
import { useCallNoticeStore } from '../../callNoticeStore';
import type { CallNotice } from '../../callNoticeTypes';
import { reportChipError } from '../../reportChipError';

const TICK_MS = 1_000;

const JOIN = actionButtonLookOf({ verb: 'Join call', variant: 'primary' });
const OPEN_LINK = actionButtonLookOf({ verb: 'Open link', variant: 'primary' });
const OPEN_EVENT = actionButtonLookOf({ verb: 'Open event', variant: 'ghost' });

type CallParams = {
  readonly call: ChipCall;
};

const dropNotice = ({ call }: CallParams): void => {
  applyCallNotice({ input: { kind: 'drop', callId: call.id } });
  const chip = useCallChipStore.getState().state;
  if (chip.kind !== 'hidden' && chip.kind !== 'offered' && chip.call.id === call.id) {
    applyChipInput({ input: { kind: 'hide' }, now: Date.now() });
  }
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
};

type ActionPair = {
  readonly action: ToastAction;
  readonly onOpen?: () => void;
};

const noticeActionsOf = ({ notice, canJoin }: ActionsParams): ActionPair => {
  const { call, phase } = notice;
  const openEvent = () =>
    reportAsync({
      title: "Couldn't open the event",
      work: openEventNotice({ call, open: openCalendarEvent }),
    });
  if (!canJoin) {
    return {
      action: {
        label: 'Open event',
        variant: OPEN_EVENT.variant,
        intent: OPEN_EVENT.intent,
        isKeptOpen: true,
        onClick: openEvent,
      },
      onOpen: openEvent,
    };
  }
  const isLinkCheck = phase === 'check-link';
  const look = isLinkCheck ? OPEN_LINK : JOIN;
  return {
    action: {
      label: isLinkCheck ? 'Open link' : 'Join call',
      variant: look.variant,
      intent: look.intent,
      isKeptOpen: true,
      onClick: () =>
        reportAsync({
          title: "Couldn't join the call",
          work: joinNotice({ notice, join: joinCall }),
        }),
    },
  };
};

type Params = Record<never, never>;

export const useCalendarNotices = ({}: Params): void => {
  const { showCalendarNotice, removeCalendarNotice } = useToast();
  const notices = useCallNoticeStore((state) => state.notices);
  const chip = useCallChipStore((state) => state.state);
  const isFocused = useIsWindowFocused();
  const isChipOn = useAwayAlertsStore((state) => state.isCallChipOn);
  const now = useNow(TICK_MS);
  const shown = useRef<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (chip.kind !== 'offered') {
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
      const actions = noticeActionsOf({ notice, canJoin: lines.canJoin });
      showCalendarNotice({
        key: lines.key,
        at: lines.at,
        title: lines.title,
        announce: calendarAnnounceOf({ notice }),
        message: lines.message,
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
  }, [notices, isFocused, isChipOn, now, showCalendarNotice, removeCalendarNotice]);

  useEffect(
    () => () => {
      for (const key of shown.current) {
        removeCalendarNotice({ key });
      }
    },
    [removeCalendarNotice],
  );
};
