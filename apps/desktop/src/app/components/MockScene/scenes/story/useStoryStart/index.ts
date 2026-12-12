import { useEffect, useState } from 'react';
import { openInboxStudio } from '../../../../../../features/inbox/openInboxStudio';
import { useAppStore } from '../../../../../../store';
import { installSceneDatabase } from '../../sceneDatabase';
import { landOnTasks } from '../landOnTasks';
import { STORY_ISSUE } from '../storyContent';
import { storyIpcAnswer } from '../storyIpc';

const STORY_RECORD_KEY = `linear:issue:demo-story-linear-${STORY_ISSUE.identifier}`;

export const useStoryStart = (): boolean => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installSceneDatabase({ fallback: storyIpcAnswer });
    useAppStore.setState({
      githubStatus: { mode: 'gh-cli', available: true, user: 'dana-r', scopes: ['repo'] },
    });
    landOnTasks();
    openInboxStudio({ focus: { recordKey: STORY_RECORD_KEY } });
    setIsReady(true);
  }, []);

  return isReady;
};
