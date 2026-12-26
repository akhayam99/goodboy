import { ScrollFade } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { firstFolderOf } from '../../../../../store/slices/projects/firstFolderOf';
import { FirstTask } from '../../../../onboarding/FirstTask';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const TITLE = 'What should get done first?';

export const BoardEmpty = ({ workspaceId }: Props) => {
  const folder = useAppStore((state) => firstFolderOf({ state, workspaceId }));
  const agentId = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.defaultProviderId ?? null,
  );
  if (folder === null) {
    return null;
  }
  return (
    <ScrollFade className="min-h-0 flex-1">
      <section
        data-slot="board-empty"
        aria-label={TITLE}
        className="flex w-full max-w-160 flex-col gap-tight py-section"
      >
        <h2 className="text-heading text-foreground">{TITLE}</h2>
        <FirstTask workspaceId={workspaceId} folder={folder} agentId={agentId} label={TITLE} />
      </section>
    </ScrollFade>
  );
};
