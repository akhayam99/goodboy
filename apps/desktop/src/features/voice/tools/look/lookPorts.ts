import { brandId, type ProjectId, type SessionId } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { portItemsOf } from '../../../monitoring/portItemsOf';
import type { LookBase } from './lookParams';
import { sessionRefOf } from './sessionRefOf';

const MAX_ROWS = 12;

export const lookPorts = ({ state, handles }: LookBase) => {
  const items = portItemsOf({ state }).filter((item) => item.ports.length > 0);
  const rows = items.slice(0, MAX_ROWS).map((item) => {
    const projectId = item.ports.find((row) => row.projectId !== null)?.projectId ?? null;
    const session =
      item.mount === null
        ? undefined
        : sessionById(state.sessions, brandId<SessionId>({ value: item.mount.sessionId }));
    return {
      ports: item.ports.map((row) => row.port),
      process: item.processName,
      kind: item.kind,
      project:
        projectId === null
          ? null
          : (projectById(state.projects, brandId<ProjectId>({ value: projectId }))?.name ?? null),
      session: session === undefined ? null : sessionRefOf({ session, handles }),
    };
  });
  if (state.monitorSnapshot === null) {
    return { isRead: false, count: null, running: [], concluded: 'The ports were not read yet.' };
  }
  return {
    isRead: true,
    count: items.length,
    running: rows,
    concluded: countNoun({ count: items.length, one: 'process on a port' }),
  };
};
