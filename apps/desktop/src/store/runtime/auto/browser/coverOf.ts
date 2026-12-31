import { browserAskOf, type BrowserCover } from '@goodboy/core/auto';
import { askedSaveOf, isOnlyAddressIn } from '@goodboy/core/auto/site-words';
import type { SessionWork } from './readSessionWork';

type Params = {
  readonly quote: string | null;
  readonly address: string;
  readonly work: SessionWork;
};

export const coverOf = ({ quote, address, work }: Params): BrowserCover | null => {
  const message = work.messages.at(-1);
  if (quote === null || message === undefined) {
    return null;
  }
  const { href, origin } = new URL(address);
  const asked = askedSaveOf({ quote, text: message.text });
  if (asked === null || href === `${origin}/`) {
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
