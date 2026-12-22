import type { CursorModel, ModelPresentation, OpencodeModel } from '@goodboy/types';
import { liveLabelOf } from './liveLabelOf';

export const LIVE_CONTEXT_WINDOW = 128_000;

export const OPENCODE_LIVE_PREFIX = 'opencode/';

type Params = {
  readonly id: string;
};

type LabelParams = {
  readonly label: string;
};

const presentationOf = ({ label }: LabelParams): ModelPresentation => ({
  family: 'other',
  group: label,
  version: 'Listed',
  order: 0,
  costTier: 'cheap',
});

export const liveCursorModelOf = ({ id }: Params): CursorModel => {
  const label = liveLabelOf({ id });
  return {
    key: id,
    isRuntime: true,
    label,
    tier: 'turn',
    contextWindow: LIVE_CONTEXT_WINDOW,
    presentation: presentationOf({ label }),
    provider: 'cursor',
    combos: [{ effort: null, thinking: false, fast: false, slug: id, maxMode: false }],
  };
};

export const isLiveOpencodeId = ({ id }: Params): boolean =>
  id.startsWith(OPENCODE_LIVE_PREFIX) && id.endsWith('-free');

export const liveOpencodeModelOf = ({ id }: Params): OpencodeModel => {
  const key = id.slice(OPENCODE_LIVE_PREFIX.length);
  const label = liveLabelOf({ id: key.replace(/-free$/, '') });
  return {
    key,
    isRuntime: true,
    label,
    tier: 'turn',
    contextWindow: LIVE_CONTEXT_WINDOW,
    presentation: presentationOf({ label }),
    provider: 'opencode',
    cliId: id,
    efforts: [],
    defaultEffort: 'medium',
  };
};
