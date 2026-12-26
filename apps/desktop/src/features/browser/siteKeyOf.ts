import { registrableDomainOf } from '../mail/view/registrableDomainOf';
import { isLoopbackHost } from './isLoopbackHost';

type Params = {
  readonly host: string;
};

const IP_ADDRESS = /^(?:\d{1,3}(?:\.\d{1,3}){3}|\[.*\])$/;

export const siteKeyOf = ({ host }: Params): string =>
  isLoopbackHost({ host }) || IP_ADDRESS.test(host) ? host : registrableDomainOf({ domain: host });
