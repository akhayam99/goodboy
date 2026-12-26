import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { mountRequestOf } from '../../../store/slices/project-mounts/mountRowModel';

export type SessionRequestLink = {
  readonly id: string;
  readonly label: string;
  readonly url: string;
};

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const sessionRequestLinksOf = ({
  state,
  sessionId,
}: Params): ReadonlyArray<SessionRequestLink> => {
  const seen = new Set<string>();
  const links = (state.sessionProjectMounts[sessionId] ?? []).flatMap((mount) => {
    const request =
      mount.mountId === undefined ? null : mountRequestOf({ state, mountId: mount.mountId });
    if (request === null || request.url === '' || seen.has(request.url)) {
      return [];
    }
    seen.add(request.url);
    return [{ id: request.url, label: `${mount.mountName} · ${mount.branch}`, url: request.url }];
  });
  const own = state.sessionGithub[sessionId]?.pr ?? null;
  return own === null || seen.has(own.url)
    ? links
    : [{ id: own.url, label: `#${own.number}`, url: own.url }, ...links];
};
