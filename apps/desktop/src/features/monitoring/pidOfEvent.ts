type Params = {
  readonly event: Event;
};

export const pidOfEvent = ({ event }: Params): number | null => {
  if (
    !(event instanceof CustomEvent) ||
    typeof event.detail !== 'object' ||
    event.detail === null
  ) {
    return null;
  }
  const pid: unknown = event.detail.pid;
  return typeof pid === 'number' ? pid : null;
};
