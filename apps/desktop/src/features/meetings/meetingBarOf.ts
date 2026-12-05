import type { MeetingMoment } from './meetingMomentOf';

export type MeetingBarActionKey =
  | 'join'
  | 'start'
  | 'pause'
  | 'resume'
  | 'pause-me'
  | 'resume-me'
  | 'keep-going'
  | 'stop'
  | 'open-settings'
  | 'copy';

export type MeetingBarAction = Readonly<{
  key: MeetingBarActionKey;
  label: string;
  variant: 'primary' | 'secondary' | 'ghost' | 'quiet';
  isDisabled: boolean;
}>;

export type MeetingBarDot = 'danger' | 'warning' | 'neutral';

export type MeetingBarView = Readonly<{
  moment: MeetingMoment;
  dot: MeetingBarDot | null;
  isPulsing: boolean;
  text: string;
  hint: string | null;
  actions: ReadonlyArray<MeetingBarAction>;
  hasReport: boolean;
}>;

type Params = {
  readonly moment: MeetingMoment;
  readonly clock: string;
  readonly minutes: number;
  readonly reason: string | null;
  readonly hasSettings: boolean;
  readonly canJoin: boolean;
  readonly isBlocked: boolean;
  readonly isConsenting: boolean;
  readonly canCopy: boolean;
};

type ActionParams = {
  readonly key: MeetingBarActionKey;
  readonly label: string;
  readonly variant: MeetingBarAction['variant'];
  readonly isDisabled?: boolean;
};

const BLOCKED_LINE = 'Another meeting is being transcribed. Stop it first.';
const CONSENT_LINE = 'Tell the others first, then press Start transcribing on the call chip.';
const START_LINE = 'Nothing starts by itself. It writes only after you press Start transcript.';

const actionOf = ({ key, label, variant, isDisabled = false }: ActionParams): MeetingBarAction => ({
  key,
  label,
  variant,
  isDisabled,
});

type HintParams = {
  readonly isBlocked: boolean;
  readonly isConsenting: boolean;
};

const hintOf = ({ isBlocked, isConsenting }: HintParams): string => {
  if (isConsenting) {
    return CONSENT_LINE;
  }
  return isBlocked ? BLOCKED_LINE : START_LINE;
};

const STOP = actionOf({ key: 'stop', label: 'Stop', variant: 'ghost' });

export const meetingBarOf = ({
  moment,
  clock,
  minutes,
  reason,
  hasSettings,
  canJoin,
  isBlocked,
  isConsenting,
  canCopy,
}: Params): MeetingBarView => {
  const base = { moment, dot: null, isPulsing: false, hint: null, hasReport: false };
  const start = actionOf({
    key: 'start',
    label: 'Start transcript',
    variant: 'primary',
    isDisabled: isBlocked || isConsenting,
  });
  if (moment === 'before' || moment === 'no-link') {
    const isJoinShown = canJoin && moment === 'before';
    return {
      ...base,
      text: moment === 'before' ? 'Transcript is off' : 'No call link in this event',
      hint: hintOf({ isBlocked, isConsenting }),
      actions: [
        ...(isJoinShown
          ? [actionOf({ key: 'join', label: 'Join call', variant: 'secondary' })]
          : []),
        start,
        ...(canCopy
          ? [actionOf({ key: 'copy', label: 'Copy as Markdown', variant: 'secondary' })]
          : []),
      ],
    };
  }
  if (moment === 'no-mic') {
    return {
      ...base,
      text: reason ?? "I couldn't start transcribing.",
      actions: [
        ...(hasSettings
          ? [
              actionOf({
                key: 'open-settings',
                label: 'Open System Settings',
                variant: 'secondary',
              }),
            ]
          : []),
        actionOf({ key: 'start', label: 'Retry', variant: 'primary', isDisabled: isBlocked }),
      ],
    };
  }
  if (moment === 'live') {
    return {
      ...base,
      dot: 'danger',
      isPulsing: true,
      text: `Transcribing ${clock}`,
      hint: 'Mic and call audio',
      actions: [
        actionOf({ key: 'pause-me', label: 'Pause me', variant: 'ghost' }),
        actionOf({ key: 'pause', label: 'Pause', variant: 'secondary' }),
        STOP,
      ],
    };
  }
  if (moment === 'mic-paused') {
    return {
      ...base,
      dot: 'danger',
      isPulsing: true,
      text: `Transcribing ${clock}`,
      hint: 'Your mic is paused. The call is still written.',
      actions: [actionOf({ key: 'resume-me', label: 'Resume me', variant: 'primary' }), STOP],
    };
  }
  if (moment === 'paused') {
    return {
      ...base,
      dot: 'warning',
      text: `Paused at ${clock}`,
      hint: 'Nothing is written.',
      actions: [actionOf({ key: 'resume', label: 'Continue', variant: 'primary' }), STOP],
    };
  }
  if (moment === 'left') {
    return {
      ...base,
      dot: 'warning',
      text: `You left the call at ${clock}`,
      hint: 'The transcript is paused.',
      actions: [actionOf({ key: 'keep-going', label: 'Keep going', variant: 'primary' }), STOP],
    };
  }
  if (moment === 'stopping') {
    return {
      ...base,
      dot: 'neutral',
      isPulsing: true,
      text: 'Saving the transcript',
      actions: [],
    };
  }
  return {
    ...base,
    text: `Saved, ${minutes} min`,
    hasReport: true,
    actions: [actionOf({ key: 'copy', label: 'Copy as Markdown', variant: 'secondary' })],
  };
};
