import { useState } from 'react';
import type { ComponentProps } from 'react';
import type { AutoLevel } from '@goodboy/core/auto';
import { AutoLimitChip } from '../../../../../../features/auto/AutoLimitChip';
import { LevelChip } from '../../../../../../features/auto/level/LevelChip';
import { ComposerRoutingPicker } from '../../../../../../features/chat/ComposerRoutingPicker';
import { ComposerFooter } from '../../../../../../shared/components/ComposerSurface/ComposerFooter';
import { ComposerSurface } from '../../../../../../shared/components/ComposerSurface';
import { LEVEL_REACH } from '../../../../../../shared/utils/levelReach';
import { TargetFrame } from './TargetFrame';

const FRAME_WIDTH = 560;

type Routing = ComponentProps<typeof ComposerRoutingPicker>['routing'];

const ROUTING: Routing = {
  effectiveProvider: 'anthropic',
  effectiveModelId: 'claude-sonnet-5-5',
  effectiveEffort: 'medium',
  connectedProviderIds: ['anthropic'],
  allowOverride: true,
  isOverridden: false,
  referenceProvider: 'anthropic',
  referenceModel: 'claude-sonnet-5-5',
  referenceEffort: 'medium',
  onSelectRoute: () => undefined,
  onResetTurnOverride: () => undefined,
};

export const FooterKitScene = () => {
  const [level, setLevel] = useState<AutoLevel>(3);
  const [usd, setUsd] = useState<number | null>(25);
  return (
    <TargetFrame width={FRAME_WIDTH} className="flex flex-col gap-2 p-6">
      <ComposerSurface>
        <p className="px-3 py-3 text-body">Fix the rounding in ledger totals for Harborline</p>
        <ComposerFooter
          start={
            <>
              <LevelChip
                value={level}
                reach={LEVEL_REACH.goal}
                isDisabled={false}
                hasShortcut={false}
                onPick={({ next }) => setLevel(next)}
              />
              <AutoLimitChip
                limit={{
                  usd,
                  isFromSession: false,
                  isDefault: usd === 25,
                  defaultUsd: 25,
                  change: setUsd,
                }}
                kind="orchestrated"
                isDisabled={false}
              />
            </>
          }
          end={<ComposerRoutingPicker routing={ROUTING} isKeyed={false} />}
        />
      </ComposerSurface>
    </TargetFrame>
  );
};
