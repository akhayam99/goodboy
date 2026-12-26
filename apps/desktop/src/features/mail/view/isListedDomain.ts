import { isDomainWithin } from './isDomainWithin';
import { MAIL_BRANDS } from './MAIL_BRANDS';

type Params = { readonly domain: string };

export const isListedDomain = ({ domain }: Params): boolean =>
  MAIL_BRANDS.some((brand) => brand.domains.some((parent) => isDomainWithin({ domain, parent })));
