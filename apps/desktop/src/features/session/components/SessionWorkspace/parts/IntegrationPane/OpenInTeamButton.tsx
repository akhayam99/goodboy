import type { TeamThreadKey } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../../../store';

type Props = {
  readonly thread: TeamThreadKey;
};

export const OpenInTeamButton = ({ thread }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={() => navigate({ studio: { kind: 'team', thread } })}
    >
      Open in Team
    </Button>
  );
};
