import { isLoopbackHost } from '../../browser/isLoopbackHost';
import { trimEdges } from '../fastLane/trimEdges';
import { sitesNamedIn } from './sitesNamedIn';
import { spelledAddressOf } from './spelledAddressOf';

type Params = {
  readonly url: string;
  readonly said: string;
};

type AddressParams = {
  readonly address: string;
};

const PREFIX = /^(?:https?:\/\/)?(?:www\.)?/iu;
const HOST = /^[^/?#]*/u;
const SIGN_IN_PATHS: ReadonlyArray<string> = ['', '/login', '/signin', '/sign-in', '/sign_in'];

const bareOf = ({ address }: AddressParams): string =>
  trimEdges({
    text: address.replace(PREFIX, '').replace(HOST, (host) => host.toLowerCase()),
  });

export const isAddressSaid = ({ url, said }: Params): boolean => {
  if (isLoopbackHost({ host: new URL(url).hostname })) {
    return true;
  }
  const wanted = bareOf({ address: url });
  const isNamed = sitesNamedIn({ text: said }).some(({ site }) =>
    SIGN_IN_PATHS.some((path) => `${bareOf({ address: site.url })}${path}` === wanted),
  );
  return (
    isNamed ||
    spelledAddressOf({ text: said })
      .split(' ')
      .some((word) => bareOf({ address: trimEdges({ text: word }) }) === wanted)
  );
};
