import type { SessionId } from '@goodboy/types';
import { browserHost } from '../../../../browser/browserHost';
import { headReadOf } from './headReadOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';
import { untrustedCache } from './untrustedCache';

type Params = {
  readonly key: string;
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly url: string;
  readonly now: number;
};

type HostParams = {
  readonly url: string;
};

const pageHostnameOf = ({ url }: HostParams): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
};

export const warmPage = async ({ key, sessionId, tabId, url, now }: Params): Promise<void> => {
  const token = untrustedCache.begin({ key });
  try {
    const page = await browserHost.pageText({ tabId, sessionId, host: pageHostnameOf({ url }) });
    const head = headReadOf({ text: page.text, maxChars: UNTRUSTED_CAPS.pageChars });
    untrustedCache.finish({
      key,
      token,
      stamp: url,
      now,
      read: {
        text: head.text,
        source: 'browser page',
        isTruncated: head.isTruncated || page.isCut,
        concluded: `Page text: ${head.text.length} characters`,
      },
    });
  } catch {
    untrustedCache.fail({ key, token });
  }
};
