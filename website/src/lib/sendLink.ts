export type SendResult = 'shared' | 'copied' | 'cancelled' | 'failed';

type Params = {
  readonly title: string;
  readonly url: string;
  readonly share: Navigator['share'] | undefined;
  readonly writeText: Clipboard['writeText'] | undefined;
};

type AbortParams = {
  readonly error: unknown;
};

const isAbort = ({ error }: AbortParams): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';

export const sendLink = async ({ title, url, share, writeText }: Params): Promise<SendResult> => {
  if (share !== undefined) {
    try {
      await share({ title, url });
      return 'shared';
    } catch (error) {
      if (isAbort({ error })) {
        return 'cancelled';
      }
    }
  }
  if (writeText === undefined) {
    return 'failed';
  }
  try {
    await writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
};
