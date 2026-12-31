import { browserAskOf, browserStartOf, type BrowserCover } from '@goodboy/core/auto';
import { askedSaveOf, isOnlyAddressIn } from '@goodboy/core/auto/site-words';
import type { OwnPages } from './readOwnPages';
import type { SessionWork } from './readSessionWork';

type Params = {
  readonly quote: string | null;
  readonly address: string;
  readonly work: SessionWork;
  readonly own: OwnPages;
};

export const coverOf = ({ quote, address, work, own }: Params): BrowserCover | null => {
  const message = work.messages.at(-1);
  if (quote === null || message === undefined) {
    return null;
  }
  const { href, origin } = new URL(address);
  const page = browserStartOf({ address, userText: message.text, ownPages: own.pages }).url;
  const asked = askedSaveOf({ quote, text: message.text });
  if (asked === null || page !== href || href === `${origin}/`) {
    return null;
  }
  if (!isOnlyAddressIn({ address: href, text: message.text })) {
    return null;
  }
  return {
    sentence: asked.sentence,
    kind: asked.kind,
    message: message.id,
    saidAt: message.saidAt,
    pages: [href],
    files: asked.hasFiles ? message.files : [],
    isAgain: work.delegations.some((delegation) => {
      const ask = browserAskOf({ request: delegation.request });
      const wasLent = ask?.cover?.message === message.id && ask.tabId !== null;
      return wasLent || ask?.usedMessage === message.id;
    }),
  };
};
