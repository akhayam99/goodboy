import { shownHostOf } from './shownHostOf';
import { webAddressOf } from './webAddressOf';

type Params = { readonly address: string };

const MAX_PATH = 28;
const PATH_START = 14;
const PATH_END = 10;

type PathParams = { readonly path: string };

const cutPathOf = ({ path }: PathParams): string =>
  path.length <= MAX_PATH ? path : `${path.slice(0, PATH_START)}\u2026${path.slice(-PATH_END)}`;

export const shortAddressOf = ({ address }: Params): string => {
  const url = webAddressOf({ text: address });
  if (url === null) {
    return cutPathOf({ path: address });
  }
  const path = `${url.pathname}${url.search}${url.hash}`;
  return `${shownHostOf({ host: url.host })}${path === '/' ? '' : cutPathOf({ path })}`;
};
