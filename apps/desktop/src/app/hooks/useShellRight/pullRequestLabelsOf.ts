import type { OpenDrawer } from '../../../store/slices/drawer/state';
import { pullRequestNumberLabel } from '../../../features/branch/pullRequestNumberLabel';
import {
  sessionPullRequestHostOf,
  sessionPullRequestOf,
  type RequestState,
} from '../../../store/slices/review-source/sessionPullRequestOf';

type Params = {
  readonly state: RequestState;
  readonly panels: ReadonlyArray<OpenDrawer>;
};

export const pullRequestLabelsOf = ({ state, panels }: Params): Readonly<Record<string, string>> =>
  Object.fromEntries(
    panels.flatMap((panel) => {
      if (panel.kind !== 'pull-request') {
        return [];
      }
      const { sessionId } = panel;
      const { mountId } = panel.payload;
      const pr = sessionPullRequestOf({ state, sessionId, mountId });
      const host = sessionPullRequestHostOf({ state, sessionId, mountId });
      return [
        [
          mountId,
          pr === null
            ? 'Pull request'
            : `${pullRequestNumberLabel({ host, number: pr.number })} ${pr.title}`,
        ],
      ];
    }),
  );
