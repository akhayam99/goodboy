import { useEffect, useRef } from 'react';
import { formatError } from '@goodboy/ui';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import { useAppStore } from '../../../../store';
import { voiceReplyStop } from '../../commands/voiceReplyStop';
import { syncMicPause } from '../../listening/syncMicPause';
import { isReplyVoiceOn } from '../../reply/isReplyVoiceOn';
import { isVoiceReadyIn } from '../../reply/isVoiceReadyIn';
import { replyTargetOf, type ReplyTarget } from '../../reply/replyTargetOf';
import { speakReply } from '../../reply/speakReply';
import { spokenReplyOf } from '../../reply/spokenReplyOf';
import { stopReply } from '../../reply/stopReply';
import { windowLabelOf } from '../../windowLabelOf';

type Handled = Pick<ReplyTarget, 'heardId' | 'key' | 'isAsk'>;

const stopSpeaking = (): void => stopReply({ getState: useAppStore.getState });

const stopLeftover = (): void => {
  if (!isTauriRuntime()) {
    return;
  }
  void voiceReplyStop({ windowLabel: windowLabelOf() }).catch((error: unknown) =>
    console.warn(`reply voice stop failed: ${formatError(error)}`),
  );
};

export const useSpokenReply = (): void => {
  const key = useAppStore((state) => replyTargetOf({ state })?.key ?? null);
  const heardId = useAppStore((state) => state.voiceHeard?.id ?? null);
  const isOn = useAppStore((state) => isReplyVoiceOn({ state }));
  const mic = useAppStore((state) => state.voiceMic);
  const handledRef = useRef<Handled | null>(null);

  useEffect(() => {
    stopLeftover();
    return stopSpeaking;
  }, []);

  useEffect(() => {
    const state = useAppStore.getState();
    const speaking = state.voiceReplySpeaking;
    if (speaking !== null && (!isOn || speaking.key !== key)) {
      stopSpeaking();
    }
    const target = replyTargetOf({ state });
    const handled = handledRef.current;
    const isToldAlready =
      target?.key === handled?.key ||
      (target?.heardId === handled?.heardId && handled?.isAsk === false);
    if (target === null || isToldAlready) {
      return;
    }
    handledRef.current = { heardId: target.heardId, key: target.key, isAsk: target.isAsk };
    const { language } = target;
    const text = spokenReplyOf({
      markdown: target.markdown,
      isWhole: target.isWhole === true,
    });
    if (!isOn || text === null || language === null || !isVoiceReadyIn({ state, language })) {
      return;
    }
    void speakReply({ key: target.key, text, language, getState: useAppStore.getState });
  }, [key, heardId, isOn]);

  useEffect(() => {
    void syncMicPause({ getState: useAppStore.getState });
  }, [mic]);
};
