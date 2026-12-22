import { cancelVoiceRun } from './cancelVoiceRun';

export const VOICE_CALL_LIMIT_MS = 25_000;

type CallParams = {
  readonly isExpired: () => boolean;
};

type Params<T> = {
  readonly runId: string;
  readonly call: (params: CallParams) => Promise<T>;
  readonly onExpired: () => void;
};

export const withCallLimit = async <T>({ runId, call, onExpired }: Params<T>): Promise<T> => {
  let isExpired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      isExpired = true;
      onExpired();
      cancelVoiceRun({ runId });
      reject(new Error('The voice call timed out.'));
    }, VOICE_CALL_LIMIT_MS);
  });
  try {
    return await Promise.race([call({ isExpired: () => isExpired }), limit]);
  } finally {
    clearTimeout(timer);
  }
};
