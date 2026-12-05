import { useState } from 'react';
import { LevelChip } from './LevelChip';
import { LevelPopover } from './LevelPopover';
import { TargetComposer } from './TargetComposer';
import { TargetFrame } from './TargetFrame';
import { DEFAULT_LEVEL, LEVELS, type LevelId } from './levels';

const FRAME_WIDTH = 520;

type SpecParams = {
  readonly id: LevelId;
};

const specOf = ({ id }: SpecParams) => LEVELS.find((level) => level.id === id) ?? LEVELS[0];

export const LevelChipScene = () => {
  const [levelId, setLevelId] = useState<LevelId>(DEFAULT_LEVEL);
  const [isOpen, setIsOpen] = useState(true);
  const level = specOf({ id: levelId });
  if (level === undefined) {
    return null;
  }

  return (
    <TargetFrame width={FRAME_WIDTH} className="flex flex-col gap-2 p-6">
      {isOpen ? (
        <LevelPopover
          selected={level}
          onPick={(next) => {
            setLevelId(next);
            setIsOpen(false);
          }}
        />
      ) : null}
      <TargetComposer
        placeholder="Message the Lead"
        model="Opus 5.5"
        level={<LevelChip level={level} isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />}
      />
    </TargetFrame>
  );
};
