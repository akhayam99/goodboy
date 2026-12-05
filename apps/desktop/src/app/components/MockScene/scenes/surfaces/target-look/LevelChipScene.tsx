import { useEffect, useState } from 'react';
import type { AutoLevel } from '@goodboy/core/auto';
import { LevelChip } from '../../../../../../features/auto/level/LevelChip';
import { LEVEL_REACH } from '../../../../../../features/auto/level/levelCopy';
import { dispatchWindowEvent } from '../../../../../../shared/lib/dispatchWindowEvent';
import { TargetComposer } from './TargetComposer';
import { TargetFrame } from './TargetFrame';

const FRAME_WIDTH = 520;

export const LevelChipScene = () => {
  const [level, setLevel] = useState<AutoLevel>(3);
  useEffect(() => {
    dispatchWindowEvent({ name: 'goodboy:open-permission-picker' });
  }, []);

  return (
    <TargetFrame width={FRAME_WIDTH} className="flex flex-col gap-2 p-6">
      <TargetComposer
        placeholder="Message the Lead"
        model="Opus 5.5"
        level={
          <LevelChip
            value={level}
            reach={LEVEL_REACH.goal}
            isDisabled={false}
            hasShortcut
            onPick={({ next }) => setLevel(next)}
          />
        }
      />
    </TargetFrame>
  );
};
