import {
  extractSpawnModel,
  MODEL_CATALOGS,
  PROVIDER_ARG_FLAGS,
  resolveCursorCombo,
  resolveModelArgs,
} from '@goodboy/core/providers';
import { isEffortLevel, type CursorModel, type ModelKey, type ProviderId } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly modelKey: ModelKey;
  readonly effort?: string | null;
};

export type ChatModelArgs = {
  readonly model: string;
  readonly effort?: string;
  readonly isMaxMode?: true;
};

type CursorParams = {
  readonly model: CursorModel;
  readonly effort: string | null | undefined;
};

type FlagParams = Pick<Params, 'provider' | 'modelKey'>;

const cursorChatModel = ({ model, effort }: CursorParams): ChatModelArgs => {
  const combo = resolveCursorCombo({
    model,
    selection: { key: model.key, ...(effort != null && isEffortLevel(effort) && { effort }) },
  });
  return {
    model: combo.slug,
    ...(combo.effort !== null && { effort: combo.effort }),
    ...(combo.maxMode === true && { isMaxMode: true }),
  };
};

const flaggedChatModel = ({ provider, modelKey }: FlagParams): ChatModelArgs => {
  const { args } = resolveModelArgs({ provider, selection: { key: modelKey } });
  const model = extractSpawnModel({ provider, args });
  const effortFlag = PROVIDER_ARG_FLAGS[provider].effortFlag;
  const flagIndex = effortFlag === null ? -1 : args.indexOf(effortFlag);
  const codexEffort = args
    .find((argument) => argument.startsWith('model_reasoning_effort='))
    ?.split('"')[1];
  const chosen = flagIndex >= 0 ? args[flagIndex + 1] : codexEffort;
  return chosen === undefined ? { model } : { model, effort: chosen };
};

export const resolveChatModel = ({ provider, modelKey, effort }: Params): ChatModelArgs => {
  const known = MODEL_CATALOGS[provider].find((candidate) => candidate.key === modelKey);
  if (known !== undefined && 'combos' in known) {
    return cursorChatModel({ model: known, effort });
  }
  return flaggedChatModel({ provider, modelKey });
};
