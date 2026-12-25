import { useEffect, useState } from 'react';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { voiceReplyStatus } from '../../../voice/commands/voiceReplyStatus';
import { silentReplyLineOf } from '../../../voice/reply/silentReplyLineOf';

export const useReplySilence = (): string | null => {
  const speakingId = useAppStore((state) => state.voiceReplySpeaking?.replyId ?? null);
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    let latest = 0;
    const read = (): void => {
      latest += 1;
      const asked = latest;
      void voiceReplyStatus().then(
        (status) => {
          if (asked === latest) {
            setLine(silentReplyLineOf({ status }));
          }
        },
        (error: unknown) => console.warn(`reply voice status failed: ${formatError(error)}`),
      );
    };
    read();
    window.addEventListener('focus', read);
    return () => {
      latest += 1;
      window.removeEventListener('focus', read);
    };
  }, [speakingId]);
  return line;
};
