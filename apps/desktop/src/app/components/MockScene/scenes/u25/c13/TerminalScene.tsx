import { useEffect, useState } from 'react';
import { LazyTerminalDrawer } from '../../../../../../features/terminal/components/LazyTerminalDrawer';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { mockSceneIpc } from '../../mockSceneIpc';
import { PageSheet } from '../../PageSheet';
import {
  DEV_TERMINAL,
  LEDGER_SESSION_ID,
  seedTerminalScene,
  terminalSceneAnswer,
} from './terminalSceneSeed';

type TerminalSceneState = 'list' | 'other' | 'menu' | 'workspace' | 'empty';

type Props = {
  readonly state: TerminalSceneState;
};

const noop = () => undefined;

const CLICK_MS = 250;

const clickLabelsOf = ({ state }: Props): ReadonlyArray<string> => {
  switch (state) {
    case 'menu':
      return ['More on payments-api'];
    case 'workspace':
      return ['harborline'];
    case 'list':
    case 'other':
    case 'empty':
      return [];
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
};

export const TerminalScene = ({ state }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    mockSceneIpc((command, payload) => terminalSceneAnswer({ command, payload }));
    seedTerminalScene({ hasTerminals: state !== 'empty' });
    setIsReady(true);
  }, [state]);

  useSceneClicks({
    isReady,
    labels: clickLabelsOf({ state }),
    selector: 'button',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }

  return (
    <main className="flex h-screen overflow-hidden bg-background text-foreground">
      <PageSheet>
        <LazyTerminalDrawer
          terminalId={DEV_TERMINAL}
          sessionId={state === 'workspace' || state === 'empty' ? null : LEDGER_SESSION_ID}
          onClose={noop}
        />
      </PageSheet>
    </main>
  );
};
