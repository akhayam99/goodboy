import { ICON_SIZE } from '@goodboy/ui';
import { LayoutGrid } from '@goodboy/ui/icons';
import { ObjectMenuOrVerb } from '../../../../features/actions/ObjectMenuOrVerb';
import { ObjectOverflowMenu } from '../../../../features/actions/ObjectOverflowMenu';
import type { StagePlaceActionTarget } from '../../../../features/actions/types';
import { StagePlaceClose } from './StagePlaceClose';
import { StageRestoreButton } from '../../StageRestoreButton';
import { useAppStore } from '../../../../store';
import { stagePlaceTitleOf } from '../../../../shared/navigation/stagePlaceTitleOf';
import type { StagePlaceId } from '../../../../store/slices/shellStage/stagePlaceIds';

type Props = {
  readonly placeId: StagePlaceId;
  readonly canClose: boolean;
};

export const StagePlaceActions = ({ placeId, canClose }: Props) => {
  const isMaximized = useAppStore(
    (state) =>
      state.currentWorkspaceId !== null &&
      state.shellStageMaximized[state.currentWorkspaceId] === placeId,
  );
  const target: StagePlaceActionTarget = { kind: 'stagePlace', placeId };
  return (
    <>
      {isMaximized ? (
        <StageRestoreButton viewId={placeId} />
      ) : (
        <ObjectMenuOrVerb
          target={target}
          menu={
            <ObjectOverflowMenu
              target={target}
              label={`Arrange ${stagePlaceTitleOf({ placeId })}`}
              trigger={<LayoutGrid size={ICON_SIZE.row} aria-hidden />}
            />
          }
        />
      )}
      {canClose ? <StagePlaceClose placeId={placeId} /> : null}
    </>
  );
};
