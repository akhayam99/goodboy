const TYPEAHEAD_RESET_MS = 500;

type Typeahead = {
  readonly query: string;
  readonly at: number;
};

type Params = {
  readonly previous: Typeahead;
  readonly key: string;
};

export const nextTypeahead = ({ previous, key }: Params): Typeahead => {
  const now = Date.now();
  return {
    query: now - previous.at > TYPEAHEAD_RESET_MS ? key : `${previous.query}${key}`,
    at: now,
  };
};
