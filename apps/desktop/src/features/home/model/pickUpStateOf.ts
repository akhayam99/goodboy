import type { SessionStageInfo } from '@goodboy/types';
import type { StatePresentation } from '../../../shared/utils/statePresentation';
import { describeSessionStage } from '../../session/session-stage';

type Params = {
  readonly info: SessionStageInfo;
};

export const pickUpStateOf = ({ info }: Params): StatePresentation | null =>
  info.stage === 'building' && info.attention === null ? null : describeSessionStage(info);
