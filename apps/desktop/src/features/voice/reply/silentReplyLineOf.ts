type Params = {
  readonly status: unknown;
};

export const silentReplyLineOf = ({ status }: Params): string | null => {
  const silence: unknown =
    typeof status === 'object' && status !== null ? Reflect.get(status, 'silence') : null;
  if (typeof silence !== 'object' || silence === null) {
    return null;
  }
  if (Reflect.get(silence, 'isRecording') === true) {
    return 'The last answer stayed silent because a meeting was being recorded.';
  }
  const app: unknown = Reflect.get(silence, 'app');
  const reason =
    typeof app === 'string' && app !== '' ? `you were in a call on ${app}` : 'you were in a call';
  return `The last answer stayed silent because ${reason}.`;
};
