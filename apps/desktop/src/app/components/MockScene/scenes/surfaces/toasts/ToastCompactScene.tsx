import { useEffect, useState } from 'react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { U25_B_TERMINAL_DRAWER_SCENES } from '../../u25/b-terminal-drawer';
import { BrowserPaneScene } from '../browser/BrowserPaneScene';
import { ToastCompactFirer, type ToastCompactSet } from './ToastCompactFirer';

export type ToastCompactBackdrop = 'plain' | 'terminal' | 'browser' | 'browser-page';

type Props = {
  readonly set: ToastCompactSet;
  readonly backdrop: ToastCompactBackdrop;
  readonly theme: 'light' | 'dark';
};

const TerminalBackdrop = U25_B_TERMINAL_DRAWER_SCENES['terminal-drawer-session'];

export const ToastCompactScene = ({ set, backdrop, theme }: Props) => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    applyDocumentTheme({ theme });
    setIsReady(true);
  }, [theme]);
  if (!isReady) {
    return null;
  }
  return (
    <>
      {backdrop === 'terminal' ? <TerminalBackdrop /> : null}
      {backdrop === 'browser' ? <BrowserPaneScene state="pane" theme={theme} /> : null}
      {backdrop === 'browser-page' ? <BrowserPaneScene state="page" theme={theme} /> : null}
      {backdrop === 'plain' ? <main className="h-screen bg-background" /> : null}
      <ToastProvider>
        <ToastCompactFirer set={set} />
      </ToastProvider>
    </>
  );
};
