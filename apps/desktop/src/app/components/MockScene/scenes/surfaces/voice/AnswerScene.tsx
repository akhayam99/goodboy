import { useCallback, useEffect } from 'react';
import { useNowSessions } from '../../../../../../shared/hooks/useNowSessions';
import { BoardShellScene } from '../../BoardShellScene';
import { installAssistantScene, type AssistantVariant } from './assistantSeed';
import { showWaitingAnswer } from './showWaitingAnswer';

type Props = {
  readonly variant: AssistantVariant;
};

export const AnswerScene = ({ variant }: Props) => {
  const { needsYou } = useNowSessions({});
  const seed = useCallback(() => installAssistantScene({ variant }), [variant]);
  useEffect(() => {
    showWaitingAnswer({ waiting: needsYou });
  }, [needsYou]);
  return <BoardShellScene afterSeed={seed} />;
};
