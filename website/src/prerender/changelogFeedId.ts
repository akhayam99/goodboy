const ID_ORIGIN = 'https://goodboy-ai.dev';

type Params = {
  readonly path: string;
};

export const changelogFeedId = ({ path }: Params) => `${ID_ORIGIN}${path}`;
