import type { OpenDrawer } from '../../../store/slices/drawer/state';
import {
  sessionPullRequestHostOf,
  sessionPullRequestOf,
  type RequestState,
} from '../../../store/slices/review-source/sessionPullRequestOf';
import { pullRequestTabOf, type PullRequestTab } from './pullRequestTabOf';

type Params = {
  readonly state: RequestState;
  readonly panels: ReadonlyArray<OpenDrawer>;
};

export const pullRequestTabsOf = ({
  state,
  panels,
}: Params): Readonly<Record<string, PullRequestTab>> =>
  Object.fromEntries(
    panels.flatMap((panel) => {
      if (panel.kind !== 'pull-request') {
        return [];
      }
      const { sessionId } = panel;
      const { mountId } = panel.payload;
      return [
        [
          mountId,
          pullRequestTabOf({
            host: sessionPullRequestHostOf({ state, sessionId, mountId }),
            pr: sessionPullRequestOf({ state, sessionId, mountId }),
          }),
        ],
      ];
    }),
  );
