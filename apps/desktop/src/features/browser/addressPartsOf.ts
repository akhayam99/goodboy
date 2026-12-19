import { hostOf } from './hostOf';
import { isFileAddress } from './isFileAddress';

type Params = {
  readonly url: string;
};

type AddressParts = {
  readonly host: string;
  readonly path: string;
};

export const addressPartsOf = ({ url }: Params): AddressParts => {
  const host = hostOf({ url });
  if (isFileAddress({ url })) {
    return { host, path: '' };
  }
  try {
    const parsed = new URL(url);
    const path = `${parsed.pathname}${parsed.search}`;
    return { host, path: path === '/' ? '' : path };
  } catch {
    return { host, path: '' };
  }
};
