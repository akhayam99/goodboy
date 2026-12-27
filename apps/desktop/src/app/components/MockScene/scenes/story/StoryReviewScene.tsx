import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../store';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import { addDemoOverlay } from '../../demo/director/addDemoOverlay';
import { WorkspaceFrame } from '../audit/WorkspaceFrame';
import { MOUNT_TARGET } from '../resolveSeed';
import { seedStoryPerson } from './seedStoryPerson';
import { STORY_REVIEW } from './storyContent';
import { showStoryBranch } from './storyBranchWorld';
import { storyDiffOf } from './storyDiffOf';
import { STORY_REVIEW_SESSION, seedStoryReview } from './storyReviewSeed';

export const StoryReviewScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const { navigate } = useAppStore.getInitialState();
    seedStoryReview();
    seedStoryPerson();
    addDemoOverlay({ answers: { worktree_diff: storyDiffOf({ phase: 'asked' }) } });
    showStoryBranch({ phase: 'asked' });
    useAppStore.setState({ navigate });
    navigate({
      to: branchPlace({
        sessionId: STORY_REVIEW_SESSION.id,
        mountPath: MOUNT_TARGET.worktreePath,
        tab: 'files',
      }),
    });
    useAppStore.setState({
      diffFocus: {
        [STORY_REVIEW_SESSION.id]: { kind: 'branch', path: STORY_REVIEW.path, threadId: null },
      },
    });
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }
  return <WorkspaceFrame session={STORY_REVIEW_SESSION} />;
};
