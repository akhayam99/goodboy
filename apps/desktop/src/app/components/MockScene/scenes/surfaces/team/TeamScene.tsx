import { useEffect, useState } from 'react';
import { SETTING_SIDEBAR_HIDDEN } from '../../../../../../features/settings/settings';
import { useAppStore } from '../../../../../../store';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { installTeamScene } from './teamSceneSeed';
import type { TeamSceneVariant } from './teamSceneTypes';

type Props = {
  readonly variant: TeamSceneVariant;
};

const CLICK_MS = 300;
const NARROW_PX = 700;
const OPEN_REFUND = 'Open Nora Vale in #payments-api';
const NO_CLICKS: ReadonlyArray<string> = [];

const CLICKS: Readonly<Partial<Record<TeamSceneVariant, ReadonlyArray<string>>>> = {
  thread: [OPEN_REFUND],
  'thread-long': ['Open Maximiliana'],
  reply: [OPEN_REFUND],
  refused: [OPEN_REFUND],
  unsure: [OPEN_REFUND],
  search: ['Search Team'],
};

export const TeamScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const isTasks = variant === 'moved-note';

  useEffect(() => {
    seedBoardScene();
    seedFrameChromeStubs();
    useAppStore.setState((state) => ({
      currentWorkspaceId: WORKSPACE_ID,
      settings: {
        ...state.settings,
        [SETTING_SIDEBAR_HIDDEN]: window.innerWidth < NARROW_PX ? '1' : '0',
      },
    }));
    installTeamScene({ variant });
    useAppStore
      .getState()
      .navigate({ studio: isTasks ? { kind: 'inbox', focus: null } : { kind: 'team' } });
    setIsReady(true);
  }, [variant, isTasks]);

  useSceneClicks({
    isReady,
    labels: CLICKS[variant] ?? NO_CLICKS,
    selector: 'button',
    match: 'contains',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <AppFrame view={isTasks ? 'inbox' : 'team'} />
    </div>
  );
};
