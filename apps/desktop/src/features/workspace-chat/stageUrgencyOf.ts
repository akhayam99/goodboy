import type { SessionStage, SessionStageInfo } from '@goodboy/types';
import { isLoudReason } from '../session/session-stage';

type Params = {
  readonly info: SessionStageInfo | undefined;
};

const ORDER: ReadonlyArray<SessionStage> = ['attention', 'running', 'review', 'building', 'done'];

export const stageUrgencyOf = ({ info }: Params): number => {
  const isQuiet =
    info?.stage === 'attention' &&
    info.attention !== null &&
    !isLoudReason({ reason: info.attention });
  return ORDER.indexOf(isQuiet ? 'review' : (info?.stage ?? 'building'));
};
