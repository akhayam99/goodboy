type Params = {
  readonly status: unknown;
};

export const silentReplyLineOf = ({ status }: Params): string | null => {
  const silence: unknown =
    typeof status === 'object' && status !== null ? Reflect.get(status, 'silence') : null;
  if (typeof silence !== 'object' || silence === null) {
    return null;
  }
  const app: unknown = Reflect.get(silence, 'app');
  const reason =
    typeof app === 'string' && app !== '' ? `you were in a call in ${app}` : 'you were in a call';
  return `The last answer stayed silent because ${reason}.`;
};
