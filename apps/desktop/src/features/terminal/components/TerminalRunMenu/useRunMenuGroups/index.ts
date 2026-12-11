import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { usePoll } from '../../../../../shared/lib/usePoll';
import {
  buildSessionScripts,
  type SessionScriptGroup,
} from '../../../../scripts/buildSessionScripts';
import { useScriptPins } from '../../../../scripts';
import { runMenuGroupsOf, type RunMenuGroup } from '../../../runMenuGroupsOf';

const TICK_MS = 1000;

type Params = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
  readonly worktreePath: string;
  readonly query: string;
  readonly isOpen: boolean;
};

export type RunMenuGroups = {
  readonly group: SessionScriptGroup | undefined;
  readonly groups: ReadonlyArray<RunMenuGroup>;
  readonly isReading: boolean;
};

export const useRunMenuGroups = ({
  sessionId,
  workspaceId,
  worktreePath,
  query,
  isOpen,
}: Params): RunMenuGroups => {
  const mounts = useAppStore((state) => state.sessionProjectMounts[sessionId] ?? EMPTY_ARRAY);
  const projects = useAppStore((state) => state.projects);
  const saved = useAppStore((state) => state.projectScripts[workspaceId] ?? EMPTY_ARRAY);
  const discovered = useAppStore((state) => state.discoveredScripts[sessionId]);
  const runs = useAppStore((state) => state.scriptRuns[sessionId]);
  const terminalRuns = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        Object.entries(state.terminalRuns).filter(([, run]) => run.sessionId === sessionId),
      ),
    ),
  );
  const loadDiscoveredScripts = useAppStore((state) => state.loadDiscoveredScripts);
  const pins = useScriptPins({ projectIds: mounts.map((mount) => mount.projectId) });
  const [now, setNow] = useState(() => Date.now());
  usePoll({
    run: () => setNow(Date.now()),
    everyMs: TICK_MS,
    isEnabled: isOpen,
    isImmediate: true,
  });

  useEffect(() => {
    void loadDiscoveredScripts({ sessionId, worktreePath });
  }, [loadDiscoveredScripts, sessionId, worktreePath]);

  const group = useMemo(
    () =>
      buildSessionScripts({ mounts, projects, saved, discovered, pins, runs }).find(
        (candidate) => candidate.worktreePath === worktreePath && candidate.isReady,
      ),
    [mounts, projects, saved, discovered, pins, runs, worktreePath],
  );
  const groups = useMemo(
    () =>
      runMenuGroupsOf({
        group,
        pins: group === undefined ? [] : (pins[group.projectId] ?? []),
        runs,
        terminalRuns,
        query,
        now,
      }),
    [group, pins, runs, terminalRuns, query, now],
  );
  return { group, groups, isReading: discovered?.[worktreePath] === undefined };
};
