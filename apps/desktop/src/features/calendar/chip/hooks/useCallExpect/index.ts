import { useEffect, useRef, type MutableRefObject } from 'react';
import { meetingRecorderCommands } from '../../../../meeting-recorder/meetingRecorderCommands';
import { isMainWindow } from '../../../../workspace/window';
import { callAppOfLink } from '../../callAppOfLink';
import { useCallChipStore } from '../../callChipStore';
import type { ChipState } from '../../callChipTypes';
import { reportChipError } from '../../reportChipError';

type StateParams = {
  readonly state: ChipState;
};

const isCallExpected = ({ state }: StateParams): boolean =>
  state.kind === 'soon' ||
  state.kind === 'countdown' ||
  state.kind === 'check-link' ||
  (state.kind === 'offered' && state.app === null);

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
  const isReminderOn = useCallChipStore(({ state }) => isCallExpected({ state }));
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
