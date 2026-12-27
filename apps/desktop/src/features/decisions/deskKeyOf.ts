type Params = {
  readonly event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>;
};

type DeskKey = Readonly<{
  key: string;
  hasModifier: boolean;
}>;

export const deskKeyOf = ({ event }: Params): DeskKey => ({
  key: event.key,
  hasModifier: event.metaKey || event.ctrlKey || event.altKey,
});
