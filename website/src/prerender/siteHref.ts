import { SITE } from '../lib/site';

const FEATURE_DOC = /^\/docs\/features\/([a-z-]+)\.md$/;
const EXTERNAL = /^(?:[a-z]+:|#)/i;

type HrefParams = {
  readonly href: string;
  readonly directory: string;
};

export const siteHref = ({ href, directory }: HrefParams) => {
  if (EXTERNAL.test(href)) {
    return href;
  }
  const url = new URL(href, `https://repo.invalid/${directory === '' ? '' : `${directory}/`}`);
  const area = url.pathname.match(FEATURE_DOC)?.[1];
  if (area !== undefined) {
    return `${SITE.doc(area)}${url.hash}`;
  }
  return `${SITE.repo}/blob/main${url.pathname}${url.hash}`;
};
