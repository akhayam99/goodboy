import { Button, EmptyState } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { openWorkspacePage } from '../../../openWorkspacePage';

type Props = {
  readonly title: string;
  readonly description: string;
};

export const BlockedBoard = ({ title, description }: Props) => (
  <div data-slot="board-empty" className="flex min-w-0 flex-col gap-4">
    <EmptyState
      icon={CONCEPT_ICONS.projectRepo}
      title={title}
      description={description}
      action={
        <Button size="md" variant="secondary" onClick={() => openWorkspacePage()}>
          Open Projects
        </Button>
      }
      size="page"
      headingLevel={2}
    />
  </div>
);
