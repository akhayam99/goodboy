import type { CursorModel, OpencodeModel, ProviderId } from '@goodboy/types';
import { CURSOR_CATALOG } from '../cursor/catalog';
import { OPENCODE_CATALOG } from '../opencode/catalog';
import { isLiveOpencodeId, liveCursorModelOf, liveOpencodeModelOf } from './liveModels';

export const MAX_LIVE_MODELS = 64;

let cursorCatalog: ReadonlyArray<CursorModel> = CURSOR_CATALOG;
let opencodeCatalog: ReadonlyArray<OpencodeModel> = OPENCODE_CATALOG;

type Params = {
  readonly providerId: ProviderId;
  readonly ids: ReadonlyArray<string>;
};

type CatalogParams = {
  readonly catalog: ReadonlyArray<{ readonly key: string }>;
};

const curatedKeys = ({ catalog }: CatalogParams): ReadonlySet<string> =>
  new Set(catalog.map((model) => model.key));

type BuildParams = {
  readonly ids: ReadonlyArray<string>;
};

type Build = (params: BuildParams) => void;

const BUILDERS: Partial<Record<ProviderId, Build>> = {
  cursor: ({ ids }) => {
    const taken = curatedKeys({ catalog: CURSOR_CATALOG });
    cursorCatalog = [
      ...CURSOR_CATALOG,
      ...ids.filter((id) => !taken.has(id)).map((id) => liveCursorModelOf({ id })),
    ];
  },
  opencode: ({ ids }) => {
    const taken = curatedKeys({ catalog: OPENCODE_CATALOG });
    opencodeCatalog = [
      ...OPENCODE_CATALOG,
      ...ids
        .filter((id) => isLiveOpencodeId({ id }))
        .map((id) => liveOpencodeModelOf({ id }))
        .filter((model) => !taken.has(model.key)),
    ];
  },
};

export const setLiveModels = ({ providerId, ids }: Params): void => {
  BUILDERS[providerId]?.({ ids: ids.length > MAX_LIVE_MODELS ? [] : ids });
};

export const readCursorCatalog = (): ReadonlyArray<CursorModel> => cursorCatalog;

export const readOpencodeCatalog = (): ReadonlyArray<OpencodeModel> => opencodeCatalog;
