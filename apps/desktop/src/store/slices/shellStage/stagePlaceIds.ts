import type { SessionId } from '@goodboy/types';

export const STAGE_PLACE_IDS = ['@board', '@mail', '@team'] as const;

export type StagePlaceId = (typeof STAGE_PLACE_IDS)[number];

export type StageViewId = SessionId | StagePlaceId;
