import { useEffect } from 'react';
import type { CallPresenceSnapshot } from '@goodboy/types';
import { meetingRecorderCommands } from '../../../../meeting-recorder/meetingRecorderCommands';
import { meetingRecorderEvents } from '../../../../meeting-recorder/meetingRecorderEvents';
import { isMainWindow } from '../../../../workspace/window';
import { useCallPresenceStore } from '../../callPresenceStore';
import { keepNewerPresence } from '../../keepNewerPresence';
import { reportChipError } from '../../reportChipError';

type Params = {
  readonly isOn: boolean;
};

type KeepParams = {
  readonly incoming: CallPresenceSnapshot;
};

const keep = ({ incoming }: KeepParams): void => {
  useCallPresenceStore.setState((current) => ({
    snapshot: keepNewerPresence({ held: current.snapshot, incoming }),
  }));
};

type GuardParams = {
  readonly isLive: () => boolean;
};

const keepWhileLive =
  ({ isLive }: GuardParams) =>
  (incoming: CallPresenceSnapshot): void => {
    if (isLive()) {
      keep({ incoming });
    }
  };

export const useCallPresence = ({ isOn }: Params): void => {
  useEffect(() => {
    if (!isMainWindow() || !isOn) {
      return;
    }
    let isLive = true;
    let stop: () => void = () => undefined;
    meetingRecorderEvents
      .presences({ onSnapshot: keepWhileLive({ isLive: () => isLive }) })
      .then((unlisten) => {
        if (!isLive) {
          unlisten();
          return null;
        }
        stop = unlisten;
        return meetingRecorderCommands.watchPresence({ isWatching: true });
      })
      .then((incoming) => {
        if (isLive && incoming !== null) {
          keep({ incoming });
        }
      })
      .catch((error: unknown) => reportChipError({ title: "Couldn't listen for calls", error }));
    return () => {
      isLive = false;
      stop();
      useCallPresenceStore.setState({ snapshot: null });
      meetingRecorderCommands
        .watchPresence({ isWatching: false })
        .catch((error: unknown) =>
          reportChipError({ title: "Couldn't stop listening for calls", error }),
        );
    };
  }, [isOn]);
};
