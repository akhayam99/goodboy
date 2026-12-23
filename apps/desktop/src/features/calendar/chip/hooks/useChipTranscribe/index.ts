import { useEffect, useMemo, useRef } from 'react';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { reportSuggestionOf } from '../../../../meetings/report/reportSuggestionOf';
import { PROVIDER_LABEL } from '../../../../providers/providerLabel';
import { isMainWindow } from '../../../../workspace/window';
import { callChipEvents } from '../../callChipEvents';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipRecorderStore } from '../../callChipRecorderStore';
import { isLapsedLeaveOf } from '../../isLapsedLeaveOf';
import { isRecorderActive } from '../../isRecorderActive';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import type { TranscribeView } from '../../callChipTranscribeTypes';
import type { ChipAction } from '../../callChipTypes';
import { reportChipError } from '../../reportChipError';
import { showChipFault } from '../../showChipFault';
import { TRANSCRIBE_CHIP_COPY } from '../../transcribeChipCopy';
import { resumeTranscribeAfterModel } from '../../resumeTranscribeAfterModel';
import { runTranscribeAction } from '../../runTranscribeAction';
import { settlePendingStart } from '../../settlePendingStart';
import { transcribeActionOf } from '../../transcribeActionOf';
import { transcribeViewOf } from '../../transcribeViewOf';
import { useCallEnd } from '../useCallEnd';
import { useIsCallOn } from '../useIsCallOn';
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

const SAVED_SHOWN_MS = 8_000;

export const useChipTranscribe = (): ChipTranscribe => {
  const snapshot = useCallChipRecorderStore((state) => state.snapshot);
  const receivedAt = useCallChipRecorderStore((state) => state.receivedAt);
  const model = useCallChipRecorderStore((state) => state.model);
  const heardAtMs = useCallChipRecorderStore(({ heard, snapshot: held }) =>
    heard !== null && heard.meetingKey === held?.meetingKey ? (heard.elapsedMs ?? 0) : 0,
  );
  const intent = useCallChipTranscribeStore((state) => state.intent);
  const provider = useAppStore((state) => reportSuggestionOf({ state }).provider);
  const isOfferShown = useCallChipStore((state) => state.state.kind === 'offered');
  const intentKey = intent.kind === 'model' || intent.kind === 'saved' ? intent.meetingKey : null;
  const meetingKey = snapshot?.meetingKey ?? intentKey;
  const { title, endAt, isAdHoc } = useMeetingFacts({ meetingKey });
  const lastActive = useRef<MeetingRecorderSnapshot | null>(null);
  const latestTitle = useRef(title);
  const isResuming = useRef(false);
  latestTitle.current = title;
  const isRecording = snapshot !== null && isRecorderActive({ snapshot });
  if (snapshot !== null && isRecording) {
    lastActive.current = snapshot;
  }
  const isLapsedLeave = snapshot !== null && isLapsedLeaveOf({ snapshot, now: Date.now() });
  const isLapsedBehindOffer = isLapsedLeave && isOfferShown;
  const callEnd = useCallEnd({
    meetingKey: isRecording ? meetingKey : null,
    endAt,
    isAdHoc,
    title,
    segmentCount: snapshot?.segmentCount ?? 0,
    isCounting: snapshot?.state === 'recording',
    snapshot,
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

  const pendingStart = useCallChipTranscribeStore((state) => state.pendingStart);
  useEffect(() => {
    if (!isMainWindow() || pendingStart === null) {
      return;
    }
    settlePendingStart({ snapshot, now: Date.now() });
  }, [snapshot, pendingStart]);

  const isModelReady = model?.state === 'ready';
  const wantedKey = intent.kind === 'model' ? intent.meetingKey : null;
  useEffect(() => {
    if (wantedKey === null || !isModelReady || isResuming.current) {
      return;
    }
    isResuming.current = true;
    resumeTranscribeAfterModel({ meetingKey: wantedKey, now: Date.now() })
      .catch((error: unknown) =>
        showChipFault({
          title: TRANSCRIBE_CHIP_COPY.failedTitle,
          error,
          retry: null,
          call: null,
        }),
      )
      .finally(() => {
        isResuming.current = false;
      });
  }, [wantedKey, isModelReady]);

  const savedAt = intent.kind === 'saved' ? intent.savedAt : null;
  useEffect(() => {
    if (savedAt === null || !isMainWindow()) {
      return;
    }
    const timer = setTimeout(
      () => {
        const current = useCallChipTranscribeStore.getState().intent;
        if (current.kind === 'saved' && current.savedAt === savedAt) {
          useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
        }
      },
      Math.max(0, savedAt + SAVED_SHOWN_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [savedAt]);

  const faultCall = intent.kind === 'fault' ? intent.call : null;
  const isFaultCallOn = useIsCallOn({ call: faultCall });
  const canRetryStart = faultCall === null || isFaultCallOn;
  const providerLabel = PROVIDER_LABEL[provider];
  const transcribe = useMemo(
    () =>
      transcribeViewOf({
        snapshot: isLapsedBehindOffer ? null : snapshot,
        receivedAt,
        model,
        intent,
        providerLabel,
        callEnd,
        heardAtMs,
        canRetryStart,
      }),
    [
      snapshot,
      isLapsedBehindOffer,
      receivedAt,
      model,
      intent,
      providerLabel,
      callEnd,
      heardAtMs,
      canRetryStart,
    ],
  );
  const isModelOffered =
    model !== null && model.state !== 'not-offered' && model.state !== 'unpublished';
  const isTranscribeOffered = isModelOffered && snapshot !== null && snapshot.isCaptureAvailable;
  const canTranscribe =
    isTranscribeOffered && (snapshot.state === 'idle' || isLapsedLeave) && intent.kind === 'none';

  return { transcribe, canTranscribe, isTranscribeOffered, isRecording };
};
