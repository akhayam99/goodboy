type Params = {
  readonly kind: 'thread' | 'mail';
  readonly key: string;
};

export const askKeyOf = ({ kind, key }: Params): string => `${kind}:${key}`;
