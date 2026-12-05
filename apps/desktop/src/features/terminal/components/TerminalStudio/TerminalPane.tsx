import { useEffect, useMemo, type ReactNode } from 'react';
import { Notice, formatError } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { terminalInstanceCache } from '../../../../shared/components/GenericTerminalPanel/terminalInstanceCache';
import { LazyGenericTerminalPanel } from '../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel';
import { useAppStore } from '../../../../store';
import { createTerminalDriver } from '../../terminalDriver';
import { openTerminalOnce } from '../../openTerminalOnce';
import { liveTerminalIdsOf } from '../../liveTerminalIdsOf';
import { WebLinkPeek } from '../../../browser/WebLinkPeek';
import { useTerminalFileLinks } from '../../hooks/useTerminalFileLinks';
import { useTerminalWebLinks } from '../../hooks/useTerminalWebLinks';
import { useTerminalOutputHandoff } from '../../hooks/useTerminalOutputHandoff';
import { useTerminalRenderer } from '../../hooks/useTerminalRenderer';
import { EndedCommandStrip } from './EndedCommandStrip';

type Props = {
  readonly tab: TerminalTab;
  readonly isActive: boolean;
  readonly sessionId?: SessionId | null;
  readonly projectName?: string | null;
  readonly branch?: string | null;
  readonly lead?: ReactNode;
};

export const TerminalPane = ({
  tab,
  isActive,
  sessionId = null,
  projectName = null,
  branch = null,
  lead = null,
}: Props) => {
  const handoff = useTerminalOutputHandoff({ sessionId, tab, projectName, branch });
  const setTerminalTabStatus = useAppStore((s) => s.setTerminalTabStatus);
  const driver = useMemo(() => createTerminalDriver({ terminalId: tab.id }), [tab.id]);
  const onOpenFileLink = useTerminalFileLinks({ tab });
  const webLinks = useTerminalWebLinks({ tab, sessionId });
  const endedCommand = useAppStore((s) =>
    tab.isRestored === true ? (s.endedWork?.terminals[tab.id] ?? null) : null,
  );
  const dismissEndedTerminal = useAppStore((s) => s.dismissEndedTerminal);
  const renderer = useTerminalRenderer();

  useEffect(
    () =>
      useAppStore.subscribe((state, previous) => {
        if (state.terminalTabs === previous.terminalTabs) {
          return;
        }
        terminalInstanceCache.sweep({ liveIds: liveTerminalIdsOf({ tabs: state.terminalTabs }) });
      }),
    [],
  );

  useEffect(() => {
    if (tab.status === 'exited') {
      return;
    }
    let isCancelled = false;
    openTerminalOnce({ id: tab.id, cwd: tab.cwd, owner: tab.owner }).catch((error: unknown) => {
      if (isCancelled) {
        return;
      }
      setTerminalTabStatus({
        owner: tab.owner,
        tabId: tab.id,
        status: 'exited',
        openError: formatError(error),
      });
    });
    return () => {
      isCancelled = true;
    };
  }, [tab.id, tab.cwd, tab.owner, tab.status, tab.prefill, setTerminalTabStatus]);

  return (
    <div className="relative min-h-0 flex-1">
      <LazyGenericTerminalPanel
        key={tab.id}
        terminalId={tab.id}
        driver={driver}
        isActive={isActive}
        isKeptAlive
        renderer={renderer}
        {...(handoff.canHandOff && {
          selectionAction: { label: handoff.askLabel, onAct: handoff.sendSelection },
        })}
        onOpenFileLink={onOpenFileLink}
        onOpenWebLink={webLinks.onOpenWebLink}
        onWebLinkHover={webLinks.onWebLinkHover}
      />
      <div className="absolute inset-x-0 top-0 z-10 flex flex-col gap-2">
        {tab.openError === undefined ? null : (
          <Notice
            tone="danger"
            placement="inline"
            role="alert"
            title="Couldn't open this terminal"
            body={tab.openError}
          />
        )}
        {endedCommand === null ? null : (
          <EndedCommandStrip
            command={endedCommand}
            onRunAgain={() => {
              driver.write(`${endedCommand}\r`);
              dismissEndedTerminal({ terminalId: tab.id });
            }}
            onDismiss={() => dismissEndedTerminal({ terminalId: tab.id })}
          />
        )}
        {lead}
      </div>
      {webLinks.peek === null ? null : <WebLinkPeek target={webLinks.peek} />}
    </div>
  );
};
