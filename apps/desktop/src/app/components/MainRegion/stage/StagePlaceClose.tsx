import { IconButton } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { closeStageView } from '../../../../shared/navigation/closeStageView';
import { stagePlaceTitleOf } from '../../../../shared/navigation/stagePlaceTitleOf';
import type { StagePlaceId } from '../../../../store/slices/shellStage/stagePlaceIds';

type Props = {
  readonly placeId: StagePlaceId;
};

export const StagePlaceClose = ({ placeId }: Props) => {
  const { pressedKey, press } = usePressed();
  return (
    <IconButton
      icon={X}
      size="xs"
      label={`Close ${stagePlaceTitleOf({ placeId })}`}
      shortcut="app.close"
      busy={pressedKey === 'close'}
      onClick={() => void press({ key: 'close', task: () => closeStageView({ viewId: placeId }) })}
    />
  );
};
