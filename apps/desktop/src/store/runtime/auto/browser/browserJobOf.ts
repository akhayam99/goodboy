import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { OfferBrowserStartParams } from '../ports';

export type BrowserJob = Readonly<{
  id: AutoDelegation['id'];
  offer: OfferBrowserStartParams | null;
}>;

type Params = BrowserJob & {
  readonly request: AutoDelegation['request'];
};

export const browserJobOf = ({ id, request, offer }: Params): BrowserJob | null =>
  browserAskOf({ request }) === null ? null : { id, offer };
