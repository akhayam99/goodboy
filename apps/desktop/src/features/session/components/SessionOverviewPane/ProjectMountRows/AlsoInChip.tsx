import { useShallow } from 'zustand/react/shallow';
import type { ProjectId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { selectAlsoOnBranchProjectIds } from '../../../../../store/slices/project-mounts/selectors';
import { AlsoInChipContent } from './AlsoInChipContent';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';

type Target = {
  readonly projectId: ProjectId;
  readonly projectName: string;
  readonly branch: string;
};

type Props = {
  readonly otherSessionId: SessionId;
  readonly targets: ReadonlyArray<Target>;
};

export const AlsoInChip = ({ otherSessionId, targets }: Props) => {
  const projectIds = useAppStore(
    useShallow((state) => selectAlsoOnBranchProjectIds({ state, otherSessionId, targets })),
  );
  const otherSession = useAppStore((state) => sessionById(state.sessions, otherSessionId) ?? null);

  if (otherSession === null) {
    return null;
  }

  const projectNames = [
    ...new Set(
      targets
        .filter((target) => projectIds.includes(target.projectId))
        .map((target) => target.projectName),
    ),
  ];

  return <AlsoInChipContent session={otherSession} projectNames={projectNames} />;
};
