import type { CliGate } from '@goodboy/core/providers';
import type { EffortLevel, ModelAxes, ModelKey } from '@goodboy/types';
import { EFFORT_LABEL } from '../../../features/chat/utils/chat-constants';
import { AxisRow } from './AxisRow';
import { CliGateLine } from '../../../features/providers/components/CliGateLine';
import { EffortChips } from './EffortChips';
import { ModelRows } from './ModelRows';
import { SubChoice } from './SubChoice';
import { pickModelOption } from './pickModelOption';
import { visibleEffortOf } from './visibleEffortOf';
import { PickerChip } from './PickerChip';

type Props = {
  readonly axes: ModelAxes;
  readonly effortValue: EffortLevel;
  readonly canEditEffort: boolean;
  readonly notice?: {
    readonly requested: EffortLevel;
    readonly applied: EffortLevel;
  };
  readonly hasMaxModeAdvisory: boolean;
  readonly cliGate: CliGate | null;
  readonly hiddenKeys?: ReadonlySet<ModelKey>;
  readonly onEffort: (level: EffortLevel) => void;
  readonly onModel: (modelKey: ModelKey) => void;
  readonly onVariant: (id: string) => void;
  readonly onToggle: (id: 'thinking' | 'fast') => void;
};

export const AxesSection = ({
  axes,
  effortValue,
  canEditEffort,
  notice,
  hasMaxModeAdvisory,
  cliGate,
  hiddenKeys,
  onEffort,
  onModel,
  onVariant,
  onToggle,
}: Props) => {
  const toggleRowLabel = 'Modes';
  const variantAxis = axes.variant;
  const effortAxis = visibleEffortOf({ axes, activeLevel: effortValue });
  const activeVersion =
    axes.version?.options.find((option) => option.id === axes.version?.activeId)?.label ?? null;
  return (
    <section aria-label="Model options" className="flex flex-col gap-default p-default">
      <ModelRows
        axis={axes.model}
        activeVersion={activeVersion}
        hiddenKeys={hiddenKeys}
        activeDetail={
          <>
            {axes.version != null && (
              <SubChoice
                label={axes.version.label}
                options={axes.version.options}
                activeId={axes.version.activeId}
                hiddenKeys={hiddenKeys}
                onSelect={({ option }) => pickModelOption({ option, onModel })}
              />
            )}
            {axes.checkpoint != null && (
              <SubChoice
                label={axes.checkpoint.label}
                options={axes.checkpoint.options}
                activeId={axes.checkpoint.activeId}
                hiddenKeys={hiddenKeys}
                onSelect={({ option }) => pickModelOption({ option, onModel })}
              />
            )}
            {variantAxis != null && (
              <SubChoice
                label={variantAxis.label}
                options={variantAxis.options}
                activeId={variantAxis.activeId}
                onSelect={({ option }) => onVariant(option.id)}
              />
            )}
          </>
        }
        onSelect={onModel}
      />
      {effortAxis != null && (
        <AxisRow label={effortAxis.label}>
          <EffortChips
            axis={effortAxis}
            value={effortValue}
            canEdit={canEditEffort}
            onPick={onEffort}
          />
        </AxisRow>
      )}
      {axes.toggles.length > 0 && (
        <AxisRow label={toggleRowLabel}>
          <div
            role="group"
            aria-label={toggleRowLabel}
            className="flex flex-wrap justify-end gap-1 rounded-lg bg-background p-1"
          >
            {axes.toggles.map((toggle) => (
              <PickerChip
                key={toggle.id}
                label={toggle.label}
                active={toggle.active}
                disabled={toggle.canToggle === false}
                title={
                  toggle.canToggle === false
                    ? `${toggle.label} can't be changed for this model`
                    : undefined
                }
                onSelect={() => onToggle(toggle.id)}
              />
            ))}
          </div>
        </AxisRow>
      )}
      {cliGate !== null && <CliGateLine gate={cliGate} />}
      {axes.requiresMaxMode && (
        <p role="status" aria-label="Max Mode" className="text-meta text-warning">
          Runs in Max Mode. Cursor bills Max Mode requests at a higher rate.
        </p>
      )}
      {hasMaxModeAdvisory && axes.requiresMaxMode === false && (
        <p role="status" aria-label="Max Mode rejected" className="text-meta text-warning">
          Cursor rejected Max Mode for this model. Check that Max Mode is available on your account,
          then retry.
        </p>
      )}
      {notice != null && (
        <p role="status" className="text-meta text-warning">
          Effort adjusted from {EFFORT_LABEL[notice.requested]} to {EFFORT_LABEL[notice.applied]}.
        </p>
      )}
    </section>
  );
};
