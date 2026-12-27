import type { StatusMarkSpec } from '@goodboy/ui';
import type { SessionStageInfo } from '@goodboy/types';
import { PULL_REQUEST_PRESENTATION } from '../../../../shared/utils/pullRequestPresentation';
import { switcherDotOf } from './switcherDotOf';

type Params = {
  readonly id: string;
  readonly info: SessionStageInfo;
  readonly mark: StatusMarkSpec;
};

export const columnMarkOf = ({ id, info, mark }: Params): StatusMarkSpec => {
  const dot = switcherDotOf({ id, info });
  if (dot !== null) {
    return { kind: 'dot', tone: dot };
  }
  if (mark.kind !== 'empty' || info.stage !== 'review' || info.prState == null) {
    return mark;
  }
  return { kind: 'dot', tone: PULL_REQUEST_PRESENTATION[info.prState].tone };
};
