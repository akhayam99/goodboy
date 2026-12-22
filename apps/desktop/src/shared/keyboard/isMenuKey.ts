type Params = {
  readonly event: Pick<KeyboardEvent, 'key' | 'shiftKey'>;
};

export const isMenuKey = ({ event }: Params): boolean =>
  (event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu';
