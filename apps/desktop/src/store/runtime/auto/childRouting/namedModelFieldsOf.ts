import { parseModelMenuName } from '@goodboy/core/orchestrator';
import { MODEL_CATALOGS, resolveStoredModelSelection } from '@goodboy/core/providers';
import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import type { RoutingRequest } from '../ports';
import { askedModelOf } from './askedModelOf';

type Params = {
  readonly request: RoutingRequest;
  readonly providers: ReadonlyArray<ProviderId>;
  readonly defaultProvider?: ProviderId | null;
};

type KeyParams = {
  readonly provider: ProviderId;
  readonly asked: string;
};

type NameParams = {
  readonly asked: string;
};

const FAMILY_WORDS: ReadonlyArray<string> = ['claude', ...PROVIDER_IDS];

const slugOf = ({ asked }: NameParams): string => asked.trim().toLowerCase().split(/\s+/).join('-');

const spellingsOf = ({ asked }: NameParams): ReadonlyArray<string> => {
  const words = asked.trim().split(/\s+/);
  const first = words[0]?.toLowerCase() ?? '';
  const bare = FAMILY_WORDS.includes(first) && words.length > 1 ? words.slice(1).join(' ') : null;
  return [asked, slugOf({ asked }), ...(bare === null ? [] : [bare, slugOf({ asked: bare })])];
};

const currentKeyOf = ({ provider, asked }: KeyParams): string | null => {
  if (MODEL_CATALOGS[provider].length === 0) {
    return null;
  }
  const spellings = spellingsOf({ asked });
  const labelled = MODEL_CATALOGS[provider].find((model) =>
    spellings.some((spelling) => model.label.toLowerCase() === spelling.toLowerCase()),
  );
  if (labelled !== undefined) {
    return labelled.key;
  }
  for (const id of spellings) {
    const stored = resolveStoredModelSelection({ provider, id });
    if (stored.report === null) {
      return stored.selection.key;
    }
  }
  return null;
};

type PoolParams = {
  readonly providers: ReadonlyArray<ProviderId>;
  readonly explicit: ProviderId | undefined;
  readonly defaultProvider: ProviderId | null;
};

const poolOf = ({
  providers,
  explicit,
  defaultProvider,
}: PoolParams): ReadonlyArray<ProviderId> => {
  if (explicit !== undefined) {
    return [explicit];
  }
  if (defaultProvider === null || !providers.includes(defaultProvider)) {
    return providers;
  }
  return [defaultProvider, ...providers.filter((id) => id !== defaultProvider)];
};

export const namedModelFieldsOf = ({
  request,
  providers,
  defaultProvider = null,
}: Params): RoutingRequest => {
  const given = askedModelOf({ request });
  if (request.isModelNamed !== true || given === null) {
    return request;
  }
  const { provider: prefixed, name } = parseModelMenuName({ text: given });
  const asked = name === '' ? given : name;
  const explicit = prefixed ?? PROVIDER_IDS.find((id) => id === request.fields.provider);
  const pool = poolOf({ providers, explicit, defaultProvider });
  for (const provider of pool) {
    const key = currentKeyOf({ provider, asked });
    if (key !== null) {
      return {
        ...request,
        writerFamily: null,
        askedModel: given,
        namedPick: { provider, key },
        fields: { ...request.fields, provider, model: key },
      };
    }
  }
  return { ...request, writerFamily: null, askedModel: given };
};
