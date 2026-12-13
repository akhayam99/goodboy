import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../../store';
import { installSceneDatabase } from '../../sceneDatabase';
import { landOnTasks } from '../landOnTasks';
import { storyIpcAnswer } from '../storyIpc';

export const useStoryStart = (): boolean => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installSceneDatabase({ fallback: storyIpcAnswer });
    useAppStore.setState({
      githubStatus: { mode: 'gh-cli', available: true, user: 'dana-r', scopes: ['repo'] },
    });
    landOnTasks();
    setIsReady(true);
  }, []);

  return isReady;
};
