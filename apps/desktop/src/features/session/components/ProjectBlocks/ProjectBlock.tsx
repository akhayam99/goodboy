import { NAMES } from '../../../../shared/utils/names';
import { Button } from '@goodboy/ui';
import type { ProjectBlock as ProjectBlockModel } from '../../central/board/projectBlocksOf';
import { BoardMergeInOrder } from './BoardMergeInOrder';
import { BoardProjectHead } from './BoardProjectHead';
import { BoardRemoveButton } from './BoardRemoveButton';
import { BoardTile } from './BoardTile';
import { ProjectWorktreesDoor } from './ProjectWorktreesDoor';
import { useBoardContext } from './useBoardContext';

type Props = {
  readonly block: ProjectBlockModel;
  readonly hasMergeDoor: boolean;
  readonly hasRemoveDoor: boolean;
  readonly onToggleFold: () => void;
};

export const ProjectBlock = ({ block, hasMergeDoor, hasRemoveDoor, onToggleFold }: Props) => {
  const { removal } = useBoardContext();
  const name = block.projectName ?? NAMES.notOnABranch;
  return (
    <div
      role="group"
      aria-label={name}
      data-board-project={name}
      className="flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default"
    >
      <BoardProjectHead
        projectId={block.projectId}
        projectName={name}
        door={
          <>
            {hasRemoveDoor && removal.targets.length > 1 ? (
              <BoardRemoveButton mountIds={null} variant="quiet" />
            ) : null}
            {hasMergeDoor ? <BoardMergeInOrder /> : null}
            {block.projectId === null ? null : (
              <ProjectWorktreesDoor projectId={block.projectId} projectName={name} />
            )}
          </>
        }
      />
      {block.rowIds.map((rowId) => (
        <BoardTile key={rowId} rowId={rowId} />
      ))}
      {block.isFoldable ? (
        <div className="flex px-3">
          <Button size="sm" variant="quiet" onClick={onToggleFold}>
            {block.hiddenCount > 0 ? `Show ${block.hiddenCount} more` : 'Show fewer'}
          </Button>
        </div>
      ) : null}
    </div>
  );
};
