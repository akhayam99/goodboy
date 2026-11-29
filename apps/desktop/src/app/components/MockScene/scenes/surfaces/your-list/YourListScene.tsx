import { useEffect, useState } from 'react';
import { PenButton } from '../../../../AppTopBar/PenButton';
import { YourListStudio } from '../../../../../../features/capture/components/YourListStudio';
import { useAppStore } from '../../../../../../store';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { PageSheet } from '../../PageSheet';
import { installYourListScene } from './yourListSceneSeed';

type Props = {
  readonly isPenOpen: boolean;
};

const NOOP = () => undefined;

const CLICK_MS = 300;
const PEN_LABELS: ReadonlyArray<string> = ['Jot a todo'];
const NO_LABELS: ReadonlyArray<string> = [];

export const YourListScene = ({ isPenOpen }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installYourListScene();
    seedBoardScene();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    setIsReady(true);
  }, []);

  useSceneClicks({
    isReady,
    labels: isPenOpen ? PEN_LABELS : NO_LABELS,
    selector: '[data-pen-button]',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }
  return (
    <main className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <div className="flex shrink-0 items-center gap-2 px-3 py-2">
        <PenButton />
      </div>
      <div className="flex min-h-0 flex-1">
        <PageSheet>
          <YourListStudio workspaceId={WORKSPACE_ID} onClose={NOOP} />
        </PageSheet>
      </div>
    </main>
  );
};
