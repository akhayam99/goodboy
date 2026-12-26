type Params = {
  readonly url: string;
};

const URL_SCHEME = /^https?:\W+/;

export const hostNameOf = ({ url }: Params): string => url.replace(URL_SCHEME, '');
