import { useState } from 'react';
import type { Meeting } from '@goodboy/types';
import { callChipCommands } from '../../../calendar/chip/callChipCommands';
import { useCallChipRecorderStore } from '../../../calendar/chip/callChipRecorderStore';
import type { TranscribeAction } from '../../../calendar/chip/callChipTranscribeTypes';
import { isRecorderActive } from '../../../calendar/chip/isRecorderActive';
import { reportChipError } from '../../../calendar/chip/reportChipError';
import { joinMeeting } from '../../../calendar/joinMeeting';
import { formatRecordingClock } from '../../../meeting-recorder/formatRecordingClock';
import { meetingRecorderCommands } from '../../../meeting-recorder/meetingRecorderCommands';
import { recordingClockMsOf } from '../../../meeting-recorder/recordingClockMsOf';
import { useNow } from '../../../../shared/hooks/useNow';
import { isWindows } from '../../../../shared/platform/isWindows';
import { meetingBarOf, type MeetingBarActionKey, type MeetingBarView } from '../../meetingBarOf';
import { meetingMomentOf } from '../../meetingMomentOf';
import { startMeetingTranscript } from '../../startMeetingTranscript';
import { useMeetingCall } from '../useMeetingCall';

type Params = {
  readonly meeting: Meeting;
  readonly minutes: number | null;
  readonly canCopy: boolean;
};

type RunParams = {
  readonly key: MeetingBarActionKey;
};

type MeetingBar = {
  readonly view: MeetingBarView;
  readonly link: string | null;
  readonly isBusy: boolean;
  readonly isLinkAsked: boolean;
  readonly run: (params: RunParams) => void;
  readonly confirmLink: () => void;
  readonly dismissLink: () => void;
};

type GuardedParams = {
  readonly task: () => Promise<void>;
};

type ActionParams = {
  readonly key: Exclude<MeetingBarActionKey, 'join' | 'start' | 'open-settings' | 'copy'>;
  readonly meetingKey: string;
};

const meetingActionOf = ({ key, meetingKey }: ActionParams): TranscribeAction => {
  if (key === 'keep-going') {
    return { kind: 'keep-going', meetingKey };
  }
  return { kind: 'recorder', op: key, meetingKey };
};

export const useMeetingBar = ({ meeting, minutes, canCopy }: Params): MeetingBar => {
  const snapshot = useCallChipRecorderStore((state) => state.snapshot);
  const receivedAt = useCallChipRecorderStore((state) => state.receivedAt);
  const call = useMeetingCall({ meeting });
  const [isBusy, setIsBusy] = useState(false);
  const [isLinkAsked, setIsLinkAsked] = useState(false);
  const meetingKey = meeting.id;
  const own = snapshot !== null && snapshot.meetingKey === meetingKey ? snapshot : null;
  const isOwnActive = own !== null && isRecorderActive({ snapshot: own });
  const now = useNow(1_000, isOwnActive);
  const isBlocked =
    snapshot !== null && isRecorderActive({ snapshot }) && snapshot.meetingKey !== meetingKey;
  const moment = meetingMomentOf({
    snapshot,
    meetingId: meetingKey,
    hasLink: call.link !== null || !call.isReady,
    hasTranscript: minutes !== null,
  });
  const clockMs =
    own === null
      ? 0
      : recordingClockMsOf({
          elapsedMs: own.elapsedMs,
          runningSince: own.state === 'recording' ? receivedAt : null,
          now,
        });
  const pane = own?.failure?.pane ?? null;
  const view = meetingBarOf({
    moment,
    clock: formatRecordingClock({ ms: clockMs }),
    minutes: minutes ?? 0,
    reason: own?.failure?.message ?? null,
    hasSettings: pane !== null,
    canJoin: call.canJoin,
    isBlocked,
    canCopy,
    canRecord: !isWindows(),
    isConsenting: own?.state === 'consenting',
  });

  const guarded = ({ task }: GuardedParams): void => {
    setIsBusy(true);
    task()
      .catch((error: unknown) =>
        reportChipError({ title: "Couldn't change the transcript", error }),
      )
      .finally(() => setIsBusy(false));
  };

  const join = (): void => {
    if (call.link === null) {
      return;
    }
    if (!call.isTrusted) {
      setIsLinkAsked(true);
      return;
    }
    void joinMeeting({ link: call.link, call: call.call });
  };

  const run = ({ key }: RunParams): void => {
    if (key === 'copy') {
      return;
    }
    if (key === 'join') {
      join();
      return;
    }
    if (key === 'start') {
      guarded({ task: () => startMeetingTranscript({ meetingKey, title: meeting.titleSnapshot }) });
      return;
    }
    if (key === 'open-settings') {
      if (pane !== null) {
        guarded({ task: () => meetingRecorderCommands.openSettings({ pane }) });
      }
      return;
    }
    guarded({ task: () => callChipCommands.act({ action: meetingActionOf({ key, meetingKey }) }) });
  };

  return {
    view,
    link: call.link,
    isBusy,
    isLinkAsked,
    run,
    confirmLink: () => {
      setIsLinkAsked(false);
      if (call.link !== null) {
        void joinMeeting({ link: call.link, call: call.call });
      }
    },
    dismissLink: () => setIsLinkAsked(false),
  };
};
