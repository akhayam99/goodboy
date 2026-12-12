import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { brandId, type MountId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { usePoll } from '../../../../../shared/lib/usePoll';
import {
  buildSessionScripts,
  type ScriptMount,
  type SessionScriptGroup,
} from '../../../../scripts/buildSessionScripts';
import { scanProjectScripts, type ScriptGroup } from '../../../../scripts/scripts';
import { useScriptPins } from '../../../../scripts';
import { endedServicesOf, type EndedService } from '../../../endedServicesOf';
import { projectAtFolder } from '../../../projectAtFolder';
import { runMenuGroupsOf, type RunMenuGroup } from '../../../runMenuGroupsOf';

const TICK_MS = 1000;
const NO_RUNS = {};

type Params = {
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId;
  readonly worktreePath: string;
  readonly query: string;
  readonly isOpen: boolean;
};

export type RunMenuGroups = {
  readonly group: SessionScriptGroup | undefined;
  readonly groups: ReadonlyArray<RunMenuGroup>;
  readonly endedServices: ReadonlyArray<EndedService>;
  readonly isAvailable: boolean;
  readonly isReading: boolean;
};

export const useRunMenuGroups = ({
  sessionId,
  workspaceId,
  worktreePath,
  query,
  isOpen,
}: Params): RunMenuGroups => {
  const sessionMounts = useAppStore((state) =>
    sessionId === null ? EMPTY_ARRAY : (state.sessionProjectMounts[sessionId] ?? EMPTY_ARRAY),
  );
  const projects = useAppStore((state) => state.projects);
  const saved = useAppStore((state) => state.projectScripts[workspaceId] ?? EMPTY_ARRAY);
  const sessionDiscovered = useAppStore((state) =>
    sessionId === null ? undefined : state.discoveredScripts[sessionId],
  );
  const runs = useAppStore((state) =>
    sessionId === null ? undefined : state.scriptRuns[sessionId],
  );
  const terminalRuns = useAppStore(
    useShallow((state) =>
      sessionId === null
        ? NO_RUNS
        : Object.fromEntries(
            Object.entries(state.terminalRuns).filter(([, run]) => run.sessionId === sessionId),
          ),
    ),
  );
  const endedWork = useAppStore((state) => state.endedWork);
  const loadDiscoveredScripts = useAppStore((state) => state.loadDiscoveredScripts);
  const reportError = useAppStore((state) => state.reportError);
  const workspaceProject =
    sessionId === null ? projectAtFolder({ projects, folder: worktreePath }) : undefined;
  const mounts = useMemo((): ReadonlyArray<ScriptMount> => {
    if (sessionId !== null) {
      return sessionMounts;
    }
    if (workspaceProject === undefined) {
      return EMPTY_ARRAY;
    }
    return [
      {
        mountId: brandId<MountId>({ value: `workspace:${workspaceProject.id}` }),
        projectId: workspaceProject.id,
        mountName: workspaceProject.name,
        branch: '',
        worktreePath,
      },
    ];
  }, [sessionId, sessionMounts, workspaceProject, worktreePath]);
  const scanned = useAppStore((state) => {
    const projectId = mounts.find((mount) => mount.worktreePath === worktreePath)?.projectId;
    return projectId === undefined ? undefined : state.monitorScanned[projectId];
  });
  const pins = useScriptPins({ projectIds: mounts.map((mount) => mount.projectId) });
  const [now, setNow] = useState(() => Date.now());
  const [workspaceScan, setWorkspaceScan] = useState<ReadonlyArray<ScriptGroup> | undefined>();
  usePoll({
    run: () => setNow(Date.now()),
    everyMs: TICK_MS,
    isEnabled: isOpen,
    isImmediate: true,
  });

  useEffect(() => {
    if (sessionId === null) {
      return undefined;
    }
    void loadDiscoveredScripts({ sessionId, worktreePath });
    return undefined;
  }, [loadDiscoveredScripts, sessionId, worktreePath]);

  useEffect(() => {
    if (sessionId !== null || workspaceProject === undefined) {
      return undefined;
    }
    let isCurrent = true;
    setWorkspaceScan(undefined);
    scanProjectScripts({ worktreePath })
      .then((groups) => {
        if (isCurrent) {
          setWorkspaceScan(groups);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setWorkspaceScan([]);
          void reportError({ recovery: CHECK_STATE, title: "Couldn't load the scripts", error });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [sessionId, workspaceProject, worktreePath, reportError]);

  const discovered = useMemo(
    () =>
      sessionId === null
        ? workspaceScan === undefined
          ? undefined
          : { [worktreePath]: workspaceScan }
        : sessionDiscovered,
    [sessionId, workspaceScan, sessionDiscovered, worktreePath],
  );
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
        scanned,
        query,
        now,
      }),
    [group, pins, runs, terminalRuns, scanned, query, now],
  );
  const endedServices = useMemo(
    () =>
      sessionId === null || group === undefined
        ? []
        : endedServicesOf({ ended: endedWork, sessionId, groups: [group] }).filter(
            (ended) =>
              !groups.some((candidate) =>
                candidate.rows.some(
                  (row) => row.script.key === ended.script.key && row.lastRun?.glyph === 'running',
                ),
              ),
          ),
    [endedWork, sessionId, group, groups],
  );
  return {
    group,
    groups,
    endedServices,
    isAvailable: sessionId !== null || workspaceProject !== undefined,
    isReading: discovered?.[worktreePath] === undefined,
  };
};
