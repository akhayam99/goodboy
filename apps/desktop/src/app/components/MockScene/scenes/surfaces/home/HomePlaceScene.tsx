import { useEffect, useState } from 'react';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../../store';
import { MainRegion } from '../../../../MainRegion';
import { WORKSPACE_ID, seedBoardScene } from '../../BoardScene';
import { seedPolicyScene } from '../../providerPolicySeed';
import { installSceneDatabase } from '../../sceneDatabase';
import { StudioFrame } from '../../StudioFrame';
import { seedStudioChrome } from '../../shellChrome';
import { homeSceneAnswerOf } from './homeSceneAnswerOf';
import { calendarSceneAnswerOf } from '../calendar/calendarSceneSeed';

type Props = {
  readonly theme: 'dark' | 'light';
  readonly layout?: string;
  readonly isCalendarConnected?: boolean;
};

export const HomePlaceScene = ({ theme, layout, isCalendarConnected = false }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    applyDocumentTheme({ theme });
    const calendar = isCalendarConnected ? calendarSceneAnswerOf({ variant: 'day' }) : null;
    installSceneDatabase({
      ...(layout !== undefined && {
        workspaceValues: { [WORKSPACE_ID]: { 'home.layout': layout } },
      }),
      fallback: ({ command, payload }) =>
        homeSceneAnswerOf({ command }) ?? calendar?.(command, payload),
    });
    seedBoardScene();
    seedPolicyScene({ workspaceId: WORKSPACE_ID });
    seedStudioChrome();
    useAppStore.setState({
      currentSessionId: null,
      openBoardWorkspaceId: null,
    });
    if (isCalendarConnected) {
      void useAppStore.getState().loadCalendarSources();
    }
    setIsReady(true);
  }, [theme, layout, isCalendarConnected]);

  if (!isReady) {
    return null;
  }
  return (
    <StudioFrame
      target={{ place: null, tool: null }}
      columnPlace="home"
      main={
        <MainRegion
          workspaceId={WORKSPACE_ID}
          currentSession={null}
          isDraftShown={false}
          renderedIds={[]}
          activeId={null}
        />
      }
    />
  );
};
