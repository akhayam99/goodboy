import type { AutoRefusalCode, MountNote } from '@goodboy/core/auto';
import type { AdmitChildInput } from '../admit';
import type { OfferBrowserStartParams } from '../ports';
import type { RestorableMount } from '../mount/restoreRefusalOf';

export type ChildRefusal = Readonly<{
  slot: number;
  code: AutoRefusalCode;
  message: string;
  latestRevision?: number | null;
  mount?: MountNote;
  restore?: RestorableMount;
}>;

export type ResolvedDelegateChild =
  | Readonly<{
      kind: 'ok';
      input: AdmitChildInput;
      notes: ReadonlyArray<string>;
      browserOffer: OfferBrowserStartParams | null;
    }>
  | Readonly<{ kind: 'refused'; refusal: ChildRefusal }>;
