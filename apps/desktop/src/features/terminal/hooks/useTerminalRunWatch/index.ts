import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { usePoll } from '../../../../shared/lib/usePoll';
import { useMonitorPolling } from '../../../../shared/hooks/useMonitorPolling';
import { listenersOfProcessTree } from '../../../monitoring/listenersOfProcessTree';
import { lastLinesOf } from '../../lastLinesOf';
import { printedUrlsOf } from '../../printedUrlsOf';
import { runUrlOf } from '../../runUrlOf';
import { showRunPage } from '../../showRunPage';
import { terminalOutputTextOf } from '../../terminalOutputTextOf';
import { terminalRunStepOf } from '../../terminalRunStepOf';
import { useTerminalLedger } from '../useTerminalLedger';
import { useTerminalLive } from '../useTerminalLive';

const TICK_MS = 1000;
const TAIL_LINES = 5;

export const useTerminalRunWatch = (): void => {
  const hasWaiting = useAppStore((state) =>
    Object.values(state.terminalRuns).some((run) => run.phase === 'waiting'),
  );
  useMonitorPolling({ isEnabled: hasWaiting });
  const live = useTerminalLive({ isEnabled: hasWaiting });
  const { exits } = useTerminalLedger({ isEnabled: hasWaiting });
  const snapshot = useAppStore((state) => state.monitorSnapshot);
  const [now, setNow] = useState(() => Date.now());

  usePoll({
    run: () => setNow(Date.now()),
    everyMs: TICK_MS,
    isEnabled: hasWaiting,
    isImmediate: false,
  });

  useEffect(() => {
    const state = useAppStore.getState();
    const openIds = new Set<string>(
      Object.values(state.terminalTabs).flatMap((tabs) => tabs.map((tab) => tab.id)),
    );
    for (const [terminalId, run] of Object.entries(state.terminalRuns)) {
      if (!openIds.has(terminalId)) {
        state.forgetTerminalRun({ terminalId });
        continue;
      }
      if (run.phase !== 'waiting') {
        continue;
      }
      const terminal = live.find((candidate) => candidate.id === terminalId);
      const listeners =
        terminal?.pid == null ? [] : listenersOfProcessTree({ snapshot, rootPid: terminal.pid });
      const step = terminalRunStepOf({ run, listeners, exit: exits.get(terminalId), now });
      if (step.kind === 'open') {
        const url = runUrlOf({
          listener: step.listener,
          printed: printedUrlsOf({ text: terminalOutputTextOf({ terminalId }) }),
        });
        if (url === null) {
          continue;
        }
        state.settleTerminalRun({ terminalId, outcome: { phase: 'opened', url } });
        void showRunPage({
          terminalId,
          sessionId: run.sessionId,
          url,
          port: step.listener.port,
        });
      }
      if (step.kind === 'quiet') {
        state.settleTerminalRun({ terminalId, outcome: { phase: 'quiet' } });
      }
      if (step.kind === 'done') {
        state.settleTerminalRun({ terminalId, outcome: { phase: 'done', exitCode: 0 } });
      }
      if (step.kind === 'failed') {
        state.settleTerminalRun({
          terminalId,
          outcome: {
            phase: 'failed',
            exitCode: step.code,
            tail: lastLinesOf({ text: terminalOutputTextOf({ terminalId }), count: TAIL_LINES }),
          },
        });
      }
    }
  }, [live, snapshot, exits, now]);
};
