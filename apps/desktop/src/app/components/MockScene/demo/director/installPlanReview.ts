import { APPROVAL_PREFIX } from './approvalPrefix';
import type { AppStore } from '../../../../../store/store';
import { STORY_PLAN_ID, STORY_ROOT_ID, STORY_SESSION_ID } from '../../scenes/story/storyWorld';
import type { DirectorStore } from './directorTypes';

type Params = {
  readonly store: DirectorStore;
};

export const installPlanReview = ({ store }: Params): void => {
  const navigate = store.getState().navigate;
  const reviewNavigate = (({ to, mode, drawer }) => {
    const state = store.getState();
    const isLead =
      to.at === 'agent' && to.sessionId === STORY_SESSION_ID && to.agentId === STORY_ROOT_ID;
    const hasPlan = (state.sessionPlans[STORY_SESSION_ID] ?? []).length > 0;
    const isApproved = (state.transcripts[STORY_ROOT_ID] ?? []).some(
      (event) => event.kind === 'user_text' && event.text.startsWith(APPROVAL_PREFIX),
    );
    if (!isLead || !hasPlan || isApproved || (drawer !== undefined && drawer !== null)) {
      navigate({ to, mode, drawer });
      return;
    }
    navigate({
      to,
      mode,
      drawer: {
        kind: 'artifact-document',
        sessionId: STORY_SESSION_ID,
        payload: { artifactId: STORY_PLAN_ID, revision: null },
      },
    });
  }) satisfies AppStore['navigate'];
  store.setState({ navigate: reviewNavigate });
};
