import type { WorkspaceId } from '@goodboy/types';
import { Button, POPOVER_WIDTH_CLASS, POPOVER_WIDTH_PX, useDropdown } from '@goodboy/ui';
import { ComposerSetting } from '../../../../shared/components/ComposerSurface/ComposerSetting';
import { RoutingLabel } from '../../../../shared/components/RoutingLabel';
import { RoutingPickerBody } from '../../../../shared/components/RoutingPicker/RoutingPickerBody';
import { recommendationSummary } from '../../../../shared/components/RoutingPicker/recommendationSummary';
import { useAppStore } from '../../../../store';
import { selectProviderRule } from '../../../../store/slices/overrides/selectProviderRule';
import { openRunDefaults } from '../../../settings/openRunDefaults';
import { RUN_MODEL_COPY } from '../../startRun/runModelCopy';
import type { RunModelView } from './useRunModel';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly model: RunModelView;
  readonly isDisabled: boolean;
};

export const RunModelChip = ({ workspaceId, model, isDisabled }: Props) => {
  const { effective, suggestion, isPinned, connectedProviders, pick } = model;
  const rule = useAppStore((state) => selectProviderRule({ state, workspaceId }));
  const dropdown = useDropdown({
    disabled: isDisabled,
    width: POPOVER_WIDTH_CLASS.wide,
    expectedWidth: POPOVER_WIDTH_PX.wide,
    expectedHeight: 520,
  });
  const summary = recommendationSummary({
    provider: effective.provider,
    model: effective.model,
    effort: effective.effort,
  });
  const state = isPinned ? RUN_MODEL_COPY.pinned : RUN_MODEL_COPY.auto;
  const isLead = model.slot.kind === 'agent' && model.slot.agentKind === 'auto';
  return (
    <ComposerSetting
      dropdown={dropdown}
      name={`${RUN_MODEL_COPY.label}: ${summary}, ${state}`}
      title={RUN_MODEL_COPY.forThisRun({ name: model.label })}
      value={
        <RoutingLabel
          provider={effective.provider}
          model={effective.model}
          effort={effective.effort}
        />
      }
      isChanged={isPinned}
      isDisabled={isDisabled}
      tooltip={`${RUN_MODEL_COPY.label}, ${state}`}
      foot={isLead ? RUN_MODEL_COPY.helpers[rule] : null}
    >
      <RoutingPickerBody
        connectedProviders={connectedProviders}
        provider={effective.provider}
        model={effective.model}
        effort={{ editable: true, value: effective.effort }}
        onClose={dropdown.close}
        recommendation={{ ...suggestion, reason: RUN_MODEL_COPY.reason }}
        recommendationKind="auto"
        overridden={isPinned}
        onChange={(route) => pick(route.provider === '' ? null : route)}
      />
      <div className="flex px-3 py-2">
        <Button
          variant="ghost"
          size="xs"
          onClick={() => {
            dropdown.close();
            openRunDefaults();
          }}
        >
          {RUN_MODEL_COPY.changeDefault}
        </Button>
      </div>
    </ComposerSetting>
  );
};
