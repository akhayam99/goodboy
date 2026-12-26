type Params = {
  readonly message: string;
};

const HTTP_STATUS = /\bstatus: (\d{3})\b/u;
const BUSY_STATUSES: ReadonlySet<string> = new Set(['403', '429']);

export const updateFailureLineOf = ({ message }: Params): string => {
  const status = HTTP_STATUS.exec(message)?.[1];
  if (status === undefined) {
    return message.replaceAll('`', '');
  }
  return BUSY_STATUSES.has(status)
    ? 'GitHub refused the download for now. Retry in a few minutes.'
    : `GitHub answered with an error (${status}). Retry in a few minutes.`;
};
