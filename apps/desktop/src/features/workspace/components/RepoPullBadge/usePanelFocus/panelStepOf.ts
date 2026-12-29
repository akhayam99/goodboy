type Params = {
  readonly event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey'>;
  readonly from: number;
  readonly count: number;
};

export const panelStepOf = ({ event, from, count }: Params): number | null => {
  if (count === 0 || event.altKey || event.metaKey || event.ctrlKey) {
    return null;
  }
  const isBack = event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey);
  if (isBack) {
    return from <= 0 ? count - 1 : from - 1;
  }
  if (event.key === 'ArrowDown' || event.key === 'Tab') {
    return (from + 1) % count;
  }
  if (event.key === 'Home') {
    return 0;
  }
  return event.key === 'End' ? count - 1 : null;
};
