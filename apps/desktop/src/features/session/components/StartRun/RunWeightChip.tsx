import { useState } from 'react';
import { Cpu } from '@goodboy/ui/icons';
import {
  ICON_SIZE,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  SegmentedTabs,
  useDropdown,
} from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { WEIGHT_CLASSES } from '@goodboy/types/weights';
import { ComposerSetting } from '../../../../shared/components/ComposerSurface/ComposerSetting';
import { recommendationSummary } from '../../../../shared/components/RoutingPicker/recommendationSummary';
import { weightOfPin } from '../../../workflows/engine/weightOfPin';
import { resolveRunWeight } from '../../startRun/resolveRunWeight';
import {
  RUN_WEIGHT_COPY,
  RUN_WEIGHT_LABEL,
  type RunWeightChoice,
} from '../../startRun/runWeightCopy';
import type { RunModelView } from './useRunModel';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly model: RunModelView;
  readonly isDisabled: boolean;
};

type PickParams = {
  readonly next: RunWeightChoice;
};

const CHOICES: ReadonlyArray<RunWeightChoice> = ['auto', ...WEIGHT_CLASSES];

const OPTIONS = CHOICES.map((choice) => ({
  value: choice,
  label: RUN_WEIGHT_LABEL[choice],
}));

export const RunWeightChip = ({ workspaceId, model, isDisabled }: Props) => {
  const { effective, suggestion, isPinned, pick } = model;
  const dropdown = useDropdown({
    disabled: isDisabled,
    width: POPOVER_WIDTH_CLASS.standard,
    expectedWidth: POPOVER_WIDTH_PX.standard,
    expectedHeight: 260,
  });
  const [error, setError] = useState<string | null>(null);
  const pinned = isPinned
    ? weightOfPin({ provider: effective.provider, model: effective.model })
    : null;
  const choice: RunWeightChoice = pinned ?? 'auto';
  const label = RUN_WEIGHT_LABEL[choice];
  const summary = recommendationSummary({
    provider: effective.provider,
    model: effective.model,
    effort: effective.effort,
  });
  const autoSummary = recommendationSummary({
    provider: suggestion.provider,
    model: suggestion.model,
    effort: suggestion.effort,
  });

  const pickChoice = ({ next }: PickParams): void => {
    setError(null);
    if (next === 'auto') {
      pick(null);
      return;
    }
    const resolution = resolveRunWeight({ workspaceId, weight: next });
    if (resolution.kind === 'refused') {
      setError(resolution.message);
      return;
    }
    pick(resolution.pin);
  };

  return (
    <ComposerSetting
      dropdown={dropdown}
      name={`${RUN_WEIGHT_COPY.label}: ${label}`}
      title={RUN_WEIGHT_COPY.title}
      icon={<Cpu size={ICON_SIZE.row} aria-hidden />}
      value={label}
      isChanged={pinned !== null}
      isDisabled={isDisabled}
      tooltip={RUN_WEIGHT_COPY.label}
      error={error}
    >
      <div className="flex min-w-0 flex-col gap-default px-3 py-default">
        <p className="text-meta text-muted-foreground">{RUN_WEIGHT_COPY.reader}</p>
        <SegmentedTabs
          size="xs"
          fill
          ariaLabel={RUN_WEIGHT_COPY.group}
          options={OPTIONS}
          value={choice}
          onChange={(next) => pickChoice({ next })}
        />
        <div className="flex min-w-0 flex-col gap-tight">
          <p className="text-meta text-foreground" data-run-weight-meaning="">
            {RUN_WEIGHT_COPY.meaningOf({ weight: choice })}
          </p>
          <p className="text-meta text-faint-foreground">
            {choice === 'auto'
              ? RUN_WEIGHT_COPY.autoNow({ summary: autoSummary })
              : RUN_WEIGHT_COPY.pickedNow({ summary })}
          </p>
        </div>
      </div>
    </ComposerSetting>
  );
};
