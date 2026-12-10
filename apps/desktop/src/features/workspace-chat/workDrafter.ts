import { MODEL_CATALOGS, providerFlags } from '@goodboy/core/providers';
import {
  isChatProvider,
  isEffortLevel,
  type EffortLevel,
  type ProviderId,
  type WorkspaceId,
} from '@goodboy/types';
import { isProviderId } from '@goodboy/types/helpers';
import { defaultChatModel, type ChatModelChoice } from '../conversation/defaultChatModel';

export type WorkDrafterChoice = ChatModelChoice & {
  readonly effort?: EffortLevel;
};

type DrafterParams = {
  readonly provider: ProviderId;
};

export const isDrafterProvider = ({ provider }: DrafterParams): boolean =>
  isChatProvider(provider) && providerFlags({ id: provider }).canDraftWorkBrief;

type FallbackParams = {
  readonly chat: { readonly provider: ProviderId; readonly model: string };
  readonly connected: ReadonlyArray<ProviderId>;
};

export const fallbackWorkDrafter = ({ chat, connected }: FallbackParams): WorkDrafterChoice =>
  isDrafterProvider({ provider: chat.provider })
    ? { provider: chat.provider, model: chat.model }
    : defaultChatModel({
        connected: connected
          .filter(isChatProvider)
          .filter((provider) => isDrafterProvider({ provider })),
      });

type KeyParams = {
  readonly workspaceId: WorkspaceId;
};

export const workDrafterSettingKey = ({ workspaceId }: KeyParams): string =>
  `chat.workDrafter.${workspaceId}`;

type ParseParams = {
  readonly raw: string | null;
};

export const parseWorkDrafter = ({ raw }: ParseParams): WorkDrafterChoice | null => {
  if (raw === null || raw === '') {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const provider: unknown = Reflect.get(parsed, 'provider');
    const model: unknown = Reflect.get(parsed, 'model');
    if (!isProviderId(provider) || !isDrafterProvider({ provider }) || typeof model !== 'string') {
      return null;
    }
    const isKnown = MODEL_CATALOGS[provider].some((entry) => entry.key === model);
    if (!isKnown) {
      return null;
    }
    const effort: unknown = Reflect.get(parsed, 'effort');
    return typeof effort === 'string' && isEffortLevel(effort)
      ? { provider, model, effort }
      : { provider, model };
  } catch {
    return null;
  }
};

type SerializeParams = {
  readonly choice: WorkDrafterChoice;
};

export const serializeWorkDrafter = ({ choice }: SerializeParams): string =>
  JSON.stringify({
    provider: choice.provider,
    model: choice.model,
    ...(choice.effort != null && { effort: choice.effort }),
  });
