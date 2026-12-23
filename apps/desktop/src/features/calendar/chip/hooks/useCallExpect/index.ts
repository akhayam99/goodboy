import { useEffect, useRef, type MutableRefObject } from 'react';
import { meetingRecorderCommands } from '../../../../meeting-recorder/meetingRecorderCommands';
import { isMainWindow } from '../../../../workspace/window';
import { callAppOfLink } from '../../callAppOfLink';
import { useCallChipStore } from '../../callChipStore';
import type { ChipState } from '../../callChipTypes';
import { reportChipError } from '../../reportChipError';

const REMINDERS: ReadonlySet<ChipState['kind']> = new Set([
  'soon',
  'countdown',
  'snoozed',
  'check-link',
]);

type Params = {
  readonly isOn: boolean;
};

type SendParams = {
  readonly queue: MutableRefObject<Promise<void>>;
  readonly apps: ReadonlyArray<string> | null;
};

const send = ({ queue, apps }: SendParams): void => {
  queue.current = queue.current
    .then(() => meetingRecorderCommands.expectPresence({ apps }))
    .catch((error: unknown) => reportChipError({ title: "Couldn't listen for calls", error }));
};

export const useCallExpect = ({ isOn }: Params): void => {
  const isReminderOn = useCallChipStore((state) => REMINDERS.has(state.state.kind));
  const link = useCallChipStore((state) =>
    state.state.kind === 'hidden' ? null : state.state.call.link,
  );
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!isMainWindow() || !isOn || !isReminderOn) {
      return;
    }
    const app = callAppOfLink({ link });
    send({ queue, apps: app === null ? [] : [app] });
    return () => send({ queue, apps: null });
  }, [isOn, isReminderOn, link]);
};
