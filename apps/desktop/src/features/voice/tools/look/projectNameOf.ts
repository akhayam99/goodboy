import type { Session } from '@goodboy/types';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { LookBase } from './lookParams';

type Params = Pick<LookBase, 'state'> & {
  readonly session: Session;
};

export const projectNameOf = ({ state, session }: Params): string | null =>
  projectById(state.projects, session.activeProjectId ?? state.sessionActiveProject[session.id])
    ?.name ?? null;
