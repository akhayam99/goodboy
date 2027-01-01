import { useEffect, useState } from 'react';
import { openStagePlace } from '../../../../../../shared/navigation/openStagePlace';
import { stagePlaceIdOf } from '../../../../../../store/slices/shellStage/stagePlaceIdOf';
import { openViewBeside } from '../../../../../../shared/navigation/openViewBeside';
import { useAppStore } from '../../../../../../store';
import { dockGridOwner } from '../../../../../../store/slices/drawer/dockGridWrites';
import { stageViewIdOf } from '../../../../../../store/slices/shellStage/stageViewIdOf';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { sceneParamList } from '../../audit/sceneParams';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { installMailScene } from '../mail/mailSceneSeed';
import { installTeamScene } from '../team/teamSceneSeed';
import { createSceneValues } from './createSceneValues';

const EMPTY_LISTS: ReadonlyArray<string> = ['browser_tab_list', 'browser_tab_trail'];

const openViews = async (): Promise<void> => {
  const [first = '@mail', ...others] = sceneParamList({ key: 'cells', separator: ',' });
  openStagePlace({ placeId: stagePlaceIdOf({ id: first }) ?? '@mail' });
  for (const name of others) {
    const session = useAppStore.getState().sessions[Number(name)];
    await openViewBeside({ viewId: session?.id ?? stageViewIdOf({ id: name }) });
  }
};

export const GridPlacesScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    seedFrameChromeStubs();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    installTeamScene({ variant: 'home' });
    installMailScene({ variant: 'home' });
    const answer = createSceneValues({
      sessionIds: () => useAppStore.getState().sessions.map((session) => session.id),
    });
    mockSceneIpc((command, payload) => {
      if (command === 'mail_sender_logo') {
        return { domain: '', logo: null };
      }
      return EMPTY_LISTS.includes(command) ? [] : answer({ command, payload });
    });
    useAppStore.setState({
      navigate: useAppStore.getInitialState().navigate,
      setCurrentSession: useAppStore.getInitialState().setCurrentSession,
    });
    dockGridOwner.take({ workspaceId: WORKSPACE_ID });
    setIsReady(true);
    void openViews();
  }, []);

  return isReady ? (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <AppFrame view="mail" hasPane hasGrid />
    </div>
  ) : null;
};
