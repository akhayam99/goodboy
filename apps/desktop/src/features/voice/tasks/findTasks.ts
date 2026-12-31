import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { attachInboxProjects } from '../../inbox/attachInboxProjects';
import { attachLinkedSession } from '../../inbox/attachLinkedSession';
import { INBOX_PROVIDERS } from '../../inbox/types';
import { codeTasksOf } from './codeTasksOf';
import { isDefaultList } from './isDefaultList';
import { isTaskOfCode } from './isTaskOfCode';
import { KNOWS_MINE } from './KNOWS_MINE';
import { orderTasks } from './orderTasks';
import { ownTasksOf } from './ownTasksOf';
import { recordsOfAskedProject } from './recordsOfAskedProject';
import { taskFitOf } from './taskFitOf';
import { taskScopeOf } from './taskScopeOf';
import { trackerNamedOf } from './trackerNamedOf';
import type { TaskAsk, TaskFind } from './types';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly ask: TaskAsk;
};

const MAX_NEAREST = 3;

export const findTasks = async ({ state, workspaceId, ask }: Params): Promise<TaskFind> => {
  const scope = taskScopeOf({ state, workspaceId, project: ask.project });
  const sources = state.trackerSources[workspaceId] ?? {};
  const there = INBOX_PROVIDERS.filter(
    (provider) => scope.connected.includes(provider) || sources[provider] !== undefined,
  );
  const named = trackerNamedOf({ said: ask.tracker });
  const wanted = there.filter((provider) =>
    ask.tracker === '' ? !isDefaultList({ ask }) || KNOWS_MINE.has(provider) : provider === named,
  );
  const base = {
    connected: there,
    isTrackerThere: ask.tracker === '' || wanted.length > 0,
    aside: there
      .filter((provider) => ask.tracker === '' && !wanted.includes(provider))
      .map((provider) => ({
        provider,
        count: (sources[provider]?.records ?? []).filter(({ state: at }) => at !== 'done').length,
      }))
      .filter(({ count }) => count > 0),
  };
  const heldAts = wanted.flatMap((provider) => {
    const at = sources[provider]?.fetchedAt;
    return at === undefined ? [] : [at];
  });
  const readAt = heldAts.length === 0 ? null : Math.min(...heldAts);
  const { code } = ask;
  if (code !== null) {
    const heldRows = wanted.flatMap((provider) =>
      recordsOfAskedProject({
        records: (sources[provider]?.records ?? []).filter((record) =>
          isTaskOfCode({ record, code }),
        ),
        provider,
        ask,
        scope,
      }),
    );
    if (heldRows.length > 0) {
      return { ...base, rows: heldRows, nearest: [], trackers: [], readAt };
    }
    const byCode =
      ask.isHeldOnly === true
        ? { records: [], trackers: [] }
        : await codeTasksOf({ scope, code, wanted });
    const placed = attachInboxProjects({
      records: byCode.records,
      projects: scope.allProjects,
      links: scope.links,
      gitlabHosts: scope.gitlabHost === null ? [] : [scope.gitlabHost],
    });
    const codeRows = wanted.flatMap((provider) =>
      recordsOfAskedProject({
        records: placed.filter((record) => record.provider === provider),
        provider,
        ask,
        scope,
      }),
    );
    if (codeRows.length > 0) {
      const rows = codeRows.map((record) => attachLinkedSession({ record, linked: scope.linked }));
      return { ...base, rows, nearest: [], trackers: byCode.trackers, readAt: null };
    }
  }
  const all = await Promise.all(
    wanted.map((provider) => ownTasksOf({ state, workspaceId, ask, scope, provider })),
  );
  const rows = all.flatMap((one) => one.rows);
  const nearest =
    rows.length > 0 || ask.phrases.length === 0
      ? []
      : all
          .flatMap(({ pool }) => pool)
          .map((record) => ({
            record,
            heldWords: taskFitOf({ record, phrases: ask.phrases }).heldWords,
          }))
          .filter(({ heldWords }) => heldWords > 0)
          .sort((a, b) => b.heldWords - a.heldWords)
          .slice(0, MAX_NEAREST)
          .map(({ record }) => record);
  return {
    ...base,
    rows: orderTasks({ records: rows, phrases: ask.phrases }),
    nearest,
    trackers: all.map(({ tracker }) => tracker),
    readAt,
  };
};
