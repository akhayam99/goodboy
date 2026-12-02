import { useCallback, useEffect, useRef, useState } from 'react';
import type { MeetingRecorderSnapshot, MeetingSettingsPane } from '@goodboy/types';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import { toCommandError, type CommandError } from '../../../../shared/lib/invokeCommand';
import { meetingRecorderCommands } from '../../meetingRecorderCommands';
import { meetingRecorderEvents } from '../../meetingRecorderEvents';
import { newerSnapshotOf } from '../../newerSnapshotOf';

type TargetParams = {
  readonly meetingKey: string;
};

type StartParams = TargetParams & {
  readonly hasConsent: boolean;
};

type SetMicParams = TargetParams & {
  readonly isPaused: boolean;
};

type OpenSettingsParams = {
  readonly pane: MeetingSettingsPane;
};

type RunParams = {
  readonly call: () => Promise<MeetingRecorderSnapshot>;
};

type MeetingRecorderControls = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly receivedAt: number;
  readonly error: CommandError | null;
  readonly start: (params: StartParams) => Promise<void>;
  readonly pause: (params: TargetParams) => Promise<void>;
  readonly resume: (params: TargetParams) => Promise<void>;
  readonly setMic: (params: SetMicParams) => Promise<void>;
  readonly stop: (params: TargetParams) => Promise<void>;
  readonly openSettings: (params: OpenSettingsParams) => Promise<void>;
};

export const useMeetingRecorder = (): MeetingRecorderControls => {
  const [snapshot, setSnapshot] = useState<MeetingRecorderSnapshot | null>(null);
  const [receivedAt, setReceivedAt] = useState(0);
  const [error, setError] = useState<CommandError | null>(null);
  const latest = useRef<MeetingRecorderSnapshot | null>(null);
  const isMounted = useRef(true);

  const apply = useCallback((incoming: MeetingRecorderSnapshot): void => {
    if (!isMounted.current || typeof incoming !== 'object') {
      return;
    }
    const next = newerSnapshotOf({ current: latest.current, incoming });
    if (next !== latest.current) {
      setReceivedAt(Date.now());
    }
    latest.current = next;
    setSnapshot(next);
  }, []);

  const fail = useCallback((rejection: unknown): void => {
    if (isMounted.current) {
      setError(toCommandError(rejection));
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    let isStopped = false;
    let unlisten: (() => void) | null = null;
    void meetingRecorderEvents.states({ onSnapshot: apply }).then((stop) => {
      if (isStopped) {
        stop();
        return;
      }
      unlisten = stop;
    });
    if (isTauriRuntime()) {
      meetingRecorderCommands.state().then(apply).catch(fail);
    }
    return () => {
      isMounted.current = false;
      isStopped = true;
      unlisten?.();
    };
  }, [apply, fail]);

  const run = useCallback(
    async ({ call }: RunParams): Promise<void> => {
      try {
        apply(await call());
        if (isMounted.current) {
          setError(null);
        }
      } catch (rejection: unknown) {
        fail(rejection);
      }
    },
    [apply, fail],
  );

  const start = useCallback(
    (params: StartParams) => run({ call: () => meetingRecorderCommands.start(params) }),
    [run],
  );
  const pause = useCallback(
    (params: TargetParams) => run({ call: () => meetingRecorderCommands.pause(params) }),
    [run],
  );
  const resume = useCallback(
    (params: TargetParams) => run({ call: () => meetingRecorderCommands.resume(params) }),
    [run],
  );
  const setMic = useCallback(
    (params: SetMicParams) => run({ call: () => meetingRecorderCommands.setMic(params) }),
    [run],
  );
  const stop = useCallback(
    (params: TargetParams) => run({ call: () => meetingRecorderCommands.stop(params) }),
    [run],
  );
  const openSettings = useCallback(
    async (params: OpenSettingsParams): Promise<void> => {
      try {
        await meetingRecorderCommands.openSettings(params);
      } catch (rejection: unknown) {
        fail(rejection);
      }
    },
    [fail],
  );

  return { snapshot, receivedAt, error, start, pause, resume, setMic, stop, openSettings };
};
