import { useEffect, useState } from 'react';
import { mockWindows } from '@tauri-apps/api/mocks';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../../store';
import { MainRegion } from '../../../../MainRegion';
import { WORKSPACE_ID, seedBoardScene } from '../../BoardScene';
import { seedPolicyScene } from '../../providerPolicySeed';
import { installSceneDatabase } from '../../sceneDatabase';
import { StudioFrame } from '../../StudioFrame';
import { seedStudioChrome } from '../../shellChrome';
import type { HomeDay } from './homeDay';
import { homeSceneAnswerOf } from './homeSceneAnswerOf';
import { seedHomeDay } from './seedHomeDay';
import { calendarSceneAnswerOf } from '../calendar/calendarSceneSeed';

type Props = {
  readonly theme: 'dark' | 'light';
  readonly day: HomeDay;
};

const QUIET_DAYS: ReadonlyArray<HomeDay> = ['quiet', 'one', 'open'];

export const HomePlaceScene = ({ theme, day }: Props) => {
  const isCalendarConnected = day !== 'nocal' && day !== 'first';
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    applyDocumentTheme({ theme });
    const calendar = isCalendarConnected
      ? calendarSceneAnswerOf({ variant: QUIET_DAYS.includes(day) ? 'quiet' : 'live' })
      : null;
    installSceneDatabase({
      fallback: ({ command, payload }) =>
        homeSceneAnswerOf({ day, command, payload }) ?? calendar?.(command, payload),
    });
    mockWindows('main');
    seedBoardScene();
    seedPolicyScene({ workspaceId: WORKSPACE_ID });
    seedStudioChrome();
    seedHomeDay({ day });
    useAppStore.setState({
      currentSessionId: null,
      openBoardWorkspaceId: null,
    });
    if (isCalendarConnected) {
      void useAppStore.getState().loadCalendarSources();
    }
    setIsReady(true);
  }, [theme, day, isCalendarConnected]);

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
