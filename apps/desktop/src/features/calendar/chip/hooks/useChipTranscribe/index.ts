import { useEffect, useMemo, useRef } from 'react';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { meetingRecorderCommands } from '../../../../meeting-recorder/meetingRecorderCommands';
import { PROVIDER_LABEL } from '../../../../providers/providerLabel';
import { isMainWindow } from '../../../../workspace/window';
import { callChipEvents } from '../../callChipEvents';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipRecorderStore } from '../../callChipRecorderStore';
import { isRecorderActive } from '../../isRecorderActive';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import type { TranscribeView } from '../../callChipTranscribeTypes';
import type { ChipAction } from '../../callChipTypes';
import { reportChipError } from '../../reportChipError';
import { runTranscribeAction } from '../../runTranscribeAction';
import { transcribeActionOf } from '../../transcribeActionOf';
import { transcribeViewOf } from '../../transcribeViewOf';
import { useAutoStop } from '../useAutoStop';
import { useMeetingFacts } from '../useMeetingFacts';

type ActionParams = {
  readonly payload: ChipAction;
};

type ChipTranscribe = {
  readonly transcribe: TranscribeView | null;
  readonly canTranscribe: boolean;
  readonly isTranscribeOffered: boolean;
  readonly isRecording: boolean;
};

const NOTICE_PROVIDER = PROVIDER_LABEL.anthropic;

export const useChipTranscribe = (): ChipTranscribe => {
  const snapshot = useCallChipRecorderStore((state) => state.snapshot);
  const receivedAt = useCallChipRecorderStore((state) => state.receivedAt);
  const model = useCallChipRecorderStore((state) => state.model);
  const intent = useCallChipTranscribeStore((state) => state.intent);
  const canReturn = useCallChipStore(
    (state) => state.state.kind !== 'hidden' && state.state.call.link !== null,
  );
  const meetingKey = snapshot?.meetingKey ?? (intent.kind === 'none' ? null : intent.meetingKey);
  const { title, endAt } = useMeetingFacts({ meetingKey });
  const lastActive = useRef<MeetingRecorderSnapshot | null>(null);
  const latestTitle = useRef(title);
  const isResuming = useRef(false);
  latestTitle.current = title;
  const isRecording = snapshot !== null && isRecorderActive({ snapshot });
  if (snapshot !== null && isRecording) {
    lastActive.current = snapshot;
  }
  const autoStopAt = useAutoStop({
    meetingKey: isRecording ? meetingKey : null,
    endAt,
    title,
    lastActive,
  });

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    let isLive = true;
    let stop: () => void = () => undefined;
    callChipEvents
      .actions({
        onEvent: ({ payload }: ActionParams) => {
          const action = transcribeActionOf({ action: payload });
          if (action === null) {
            return;
          }
          void runTranscribeAction({
            action,
            snapshot: lastActive.current,
            title: latestTitle.current,
            now: Date.now(),
          });
        },
      })
      .then((unlisten) => {
        if (!isLive) {
          unlisten();
          return;
        }
        stop = unlisten;
      })
      .catch((error: unknown) =>
        reportChipError({ title: "Couldn't listen for the call chip", error }),
      );
    return () => {
      isLive = false;
      stop();
    };
  }, []);

  const isModelReady = model?.state === 'ready';
  const wantedKey = intent.kind === 'model' ? intent.meetingKey : null;
  useEffect(() => {
    if (wantedKey === null || !isModelReady || isResuming.current) {
      return;
    }
    isResuming.current = true;
    useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
    meetingRecorderCommands
      .start({ meetingKey: wantedKey, hasConsent: false })
      .catch((error: unknown) => reportChipError({ title: "Couldn't start transcribing", error }))
      .finally(() => {
        isResuming.current = false;
      });
  }, [wantedKey, isModelReady]);

  const transcribe = useMemo(
    () =>
      transcribeViewOf({
        snapshot,
        receivedAt,
        title,
        model,
        intent,
        providerLabel: NOTICE_PROVIDER,
        autoStopAt,
        canReturn,
      }),
    [snapshot, receivedAt, title, model, intent, autoStopAt, canReturn],
  );
  const isModelOffered =
    model !== null && model.state !== 'not-offered' && model.state !== 'unpublished';
  const isTranscribeOffered = isModelOffered && snapshot !== null && snapshot.isCaptureAvailable;
  const canTranscribe = isTranscribeOffered && snapshot.state === 'idle' && intent.kind === 'none';

  return { transcribe, canTranscribe, isTranscribeOffered, isRecording };
};
