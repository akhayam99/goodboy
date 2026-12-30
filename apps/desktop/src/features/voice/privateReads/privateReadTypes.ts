export type PrivateReadId = 'mail' | 'meetings' | 'threads';

export type PrivateReadConsent = {
  readonly settingKey: string;
  readonly title: string;
  readonly detail: string;
  readonly ask: string;
  readonly again: string;
};

export type PrivateRead = {
  readonly tools: ReadonlyArray<string>;
  readonly about: string;
  readonly one: string;
  readonly noReader: string;
  readonly consent: PrivateReadConsent | null;
};
