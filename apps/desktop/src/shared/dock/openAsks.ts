export type AskPressParams = { readonly question: string | null };

export type AskRefusal = { readonly reason: string };

export type OpenAsk = {
  readonly key: string;
  readonly press: (params: AskPressParams) => Promise<AskRefusal | null>;
};

type ShowParams = { readonly ask: OpenAsk };

type KeyParams = { readonly key: string };

const shown = new Map<string, OpenAsk>();

export const openAsks = {
  show: ({ ask }: ShowParams): (() => void) => {
    shown.set(ask.key, ask);
    return () => {
      if (shown.get(ask.key) === ask) {
        shown.delete(ask.key);
      }
    };
  },
  of: ({ key }: KeyParams): OpenAsk | null => shown.get(key) ?? null,
};
