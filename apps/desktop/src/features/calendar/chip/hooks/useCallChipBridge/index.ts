import { useCallback, useEffect, useRef } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore, useCurrentWorkspace } from '../../../../../store';
import { openDestination } from '../../../../../shared/navigation/openDestination';
import { startPoll } from '../../../../../shared/lib/usePoll/startPoll';
import { joinFacts } from '../../../../../shared/utils/joinFacts';
import { formatClock } from '../../../../../shared/utils/time/formatClock';
import { focusWindow, isMainWindow, MAIN_WINDOW_LABEL } from '../../../../workspace/window';
import { useAwayAlertsStore } from '../../../../notifications/away/awayAlertsStore';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { listenCallBannerTaps } from '../../../../notifications/away/listenCallBannerTaps';
import { showCallBanner } from '../../../../notifications/away/showCallBanner';
import { linkHostOf } from '../../../linkHostOf';
import { listLiveCalendarEvents } from '../../../listLiveCalendarEvents';
import { applyCallNotice } from '../../applyCallNotice';
import { applyChipInput } from '../../applyChipInput';
import { callChipCommands } from '../../callChipCommands';
import { callChipEvents } from '../../callChipEvents';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import type { CallAlert, ChipAction, ChipCall } from '../../callChipTypes';
import { useCallOfferStore } from '../../callOfferStore';
import { callsOf } from '../../callsOf';
import { chipLeaveOf } from '../../chipLeaveOf';
import { endChipCall } from '../../endChipCall';
import { LIVE_AFTER_END_MS } from '../../liveCallOf';
import { releaseHeldNotices } from '../../releaseHeldNotices';
import { reportChipError } from '../../reportChipError';
import { upcomingCallsOf } from '../../upcomingCallsOf';

const LOAD_EVERY_MS = 5 * 60_000;
const LOOK_BACK_MS = 60 * 60_000;
const LOOK_AHEAD_MS = 3 * 60 * 60_000;

type CallParams = {
  readonly call: ChipCall;
};

type Subscribe = () => Promise<() => void>;

type SubscribeParams = {
  readonly start: Subscribe;
};

const listenChipEvent = ({ start }: SubscribeParams): (() => void) => {
  let stop: (() => void) | null = null;
  let isLive = true;
  start()
    .then((teardown) => {
      if (!isLive) {
        teardown();
        return;
      }
      stop = teardown;
    })
    .catch((error: unknown) => reportChipError({ title: "Couldn't listen for calls", error }));
  return () => {
    isLive = false;
    stop?.();
  };
};

const bannerOnce = ({ call }: CallParams): void => {
  showCallBanner({
    eventId: call.id,
    title: call.title,
    body: joinFacts({
      facts: [
        formatClock({ at: call.start }),
        call.link === null ? null : linkHostOf({ link: call.link }),
      ],
    }),
  }).catch((error: unknown) => reportChipError({ title: "Couldn't show the call banner", error }));
};

const openCalendar = async (): Promise<void> => {
  await focusWindow(MAIN_WINDOW_LABEL);
  openDestination({ id: 'calendar' });
};

type WorkspaceParams = {
  readonly workspaceId: WorkspaceId | null;
  readonly now: number;
};

type AlertParams = {
  readonly payload: CallAlert;
};

type ActionParams = {
  readonly payload: ChipAction;
};

type ShowFailedParams = {
  readonly call: ChipCall;
  readonly error: unknown;
};

type CallChipBridge = {
  readonly isChipShown: boolean;
  readonly onShowFailed: (params: ShowFailedParams) => void;
};

const endMissedCall = async ({ workspaceId, now }: WorkspaceParams): Promise<void> => {
  const { quiet } = useCallQuietStore.getState();
  if (quiet === null || now < quiet.until) {
    return;
  }
  const held = useCallQuietStore.getState().endQuiet({ eventId: quiet.eventId });
  await releaseHeldNotices({ held, workspaceId });
};

const isNoticeWanted = ({ call }: CallParams): boolean => {
  const chip = useCallChipStore.getState().state;
  const isOffered = chip.kind === 'offered' && chip.call.id === call.id;
  return !isOffered && !useCallOfferStore.getState().answered.includes(call.id);
};

export const useCallChipBridge = (): CallChipBridge => {
  const sources = useAppStore((state) => state.calendarSources);
  const roles = useAppStore((state) => state.calendarRoles);
  const workspaceId = useCurrentWorkspace()?.id ?? null;
  const chip = useCallChipStore((state) => state.state);
  const isChipUp = chip.kind !== 'hidden';
  const isChipOn = useAwayAlertsStore((state) => state.isCallChipOn);
  const calls = useRef<ReadonlyMap<string, ChipCall>>(new Map());
  const bannered = useRef<Set<string>>(new Set());
  const workspace = useRef(workspaceId);
  workspace.current = workspaceId;

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    void useAppStore.getState().loadCalendarSources();
  }, []);

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    let isLive = true;
    let latest = 0;
    const load = async (): Promise<void> => {
      latest += 1;
      const mine = latest;
      const now = Date.now();
      await endMissedCall({ workspaceId: workspace.current, now });
      const refs = sources.map((source) => ({ id: source.id, kind: source.kind }));
      const listed =
        refs.length === 0
          ? []
          : (
              await listLiveCalendarEvents({
                sources: refs,
                from: now - LOOK_BACK_MS,
                to: now + LOOK_AHEAD_MS,
              })
            ).items;
      if (!isLive || mine !== latest) {
        return;
      }
      const live = callsOf({ events: listed, roles, now, graceMs: LIVE_AFTER_END_MS });
      const found = upcomingCallsOf({ live, now });
      const reminders = upcomingCallsOf({
        live: callsOf({ events: listed, roles, now, isLinkRequired: false }).filter(
          (call) => call.link === null,
        ),
        now,
      });
      const armed = [...found, ...reminders];
      calls.current = new Map(armed.map((call) => [call.id, call]));
      useCallChipTranscribeStore.setState({ upcoming: found, live });
      applyCallNotice({ input: { kind: 'keep', calls: armed } });
      await callChipCommands.arm({
        calls: armed.map((call) => ({ eventId: call.id, start: call.start, end: call.end })),
      });
    };
    const run = (): void => {
      load().catch((error: unknown) =>
        reportChipError({ title: "Couldn't check your next calls", error }),
      );
    };
    const stopPoll = startPoll({ run, everyMs: LOAD_EVERY_MS, gate: 'always', isImmediate: true });
    return () => {
      isLive = false;
      stopPoll();
    };
  }, [sources, roles]);

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    const onAlert = ({ payload }: AlertParams): void => {
      const call = calls.current.get(payload.eventId);
      if (call === undefined) {
        return;
      }
      const now = Date.now();
      if (payload.moment === 'ended') {
        applyCallNotice({ input: { kind: 'alert', moment: 'ended', call } });
        endChipCall({ call, workspaceId: workspace.current, now }).catch((error: unknown) =>
          reportChipError({ title: "Couldn't close the call chip", error }),
        );
        return;
      }
      if (call.isDeclined === true) {
        return;
      }
      if (!useAwayAlertsStore.getState().isCallChipOn) {
        if (!bannered.current.has(call.id)) {
          bannered.current.add(call.id);
          bannerOnce({ call });
        }
        return;
      }
      applyChipInput({ input: { kind: 'alert', moment: payload.moment, call }, now });
      if (isNoticeWanted({ call })) {
        applyCallNotice({ input: { kind: 'alert', moment: payload.moment, call } });
      }
    };
    const onAction = ({ payload }: ActionParams): void => {
      if (payload.kind !== 'join' && payload.kind !== 'hide' && payload.kind !== 'joined') {
        return;
      }
      const held = useCallChipStore.getState().state;
      if (payload.kind === 'hide' && held.kind !== 'hidden') {
        applyCallNotice({ input: { kind: 'drop', callId: held.call.id } });
      }
      applyChipInput({ input: payload, now: Date.now() });
    };
    const stops = [
      listenChipEvent({ start: () => callChipEvents.alerts({ onEvent: onAlert }) }),
      listenChipEvent({ start: () => callChipEvents.actions({ onEvent: onAction }) }),
      listenChipEvent({
        start: () =>
          listenCallBannerTaps({
            onTap: () => {
              openCalendar().catch((error: unknown) =>
                reportChipError({ title: "Couldn't open the calendar", error }),
              );
            },
          }),
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, []);

  useEffect(() => {
    const leave = chipLeaveOf({ state: chip });
    if (!isMainWindow() || leave === null) {
      return;
    }
    const timer = setTimeout(
      () => applyChipInput({ input: leave.input, now: Date.now() }),
      Math.max(0, leave.at - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [chip]);

  const onShowFailed = useCallback(({ call, error }: ShowFailedParams): void => {
    if (bannered.current.has(call.id)) {
      return;
    }
    bannered.current.add(call.id);
    reportChipError({ title: "Couldn't show the call chip", error });
    bannerOnce({ call });
  }, []);

  return { isChipShown: isMainWindow() && isChipOn && isChipUp, onShowFailed };
};
