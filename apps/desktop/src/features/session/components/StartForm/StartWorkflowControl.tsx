import { X } from '@goodboy/ui/icons';
import {
  Button,
  Checkbox,
  ICON_SIZE,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
} from '@goodboy/ui';
import type { RunRouteCloseness, Workflow } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ComposerSetting } from '../../../../shared/components/ComposerSurface/ComposerSetting';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import { liveStepsOf } from './liveStepsOf';
import { StartWorkflowSteps } from './StartWorkflowSteps';

type ClosenessParams = {
  readonly next: RunRouteCloseness;
};

type Props = {
  readonly workflow: Workflow;
  readonly closeness: RunRouteCloseness;
  readonly isDisabled: boolean;
  readonly onCloseness: (params: ClosenessParams) => void;
  readonly onRemove: () => void;
};

const Icon = CONCEPT_ICONS.workflows;

export const StartWorkflowControl = ({
  workflow,
  closeness,
  isDisabled,
  onCloseness,
  onRemove,
}: Props) => {
  const dropdown = useDropdown({
    width: POPOVER_WIDTH_CLASS.standard,
    expectedWidth: POPOVER_WIDTH_PX.standard,
    expectedHeight: 360,
  });
  const steps = liveStepsOf({ workflow });

  return (
    <ComposerSetting
      dropdown={dropdown}
      name={`${START_KIND_COPY.preset} ${workflow.name}`}
      title={START_KIND_COPY.preset}
      icon={<Icon size={ICON_SIZE.row} aria-hidden />}
      value={workflow.name}
      isDisabled={isDisabled}
      tooltip={workflow.name}
    >
      <div className="flex min-w-0 flex-col gap-default px-3 py-default">
        <p className="min-w-0 truncate text-chip text-foreground">{workflow.name}</p>
        {steps.length > 0 ? <StartWorkflowSteps steps={steps} /> : null}
        <Checkbox
          label={START_KIND_COPY.keepSteps}
          checked={closeness === 'follow'}
          disabled={isDisabled}
          onChange={(isChecked) => onCloseness({ next: isChecked ? 'follow' : 'adapt' })}
        />
        <div className="flex min-w-0 items-center">
          <Button
            variant="ghost"
            size="sm"
            disabled={isDisabled}
            onClick={() => {
              dropdown.close();
              onRemove();
            }}
          >
            <X size={ICON_SIZE.row} aria-hidden />
            {START_KIND_COPY.removeWorkflow}
          </Button>
        </div>
      </div>
    </ComposerSetting>
  );
};
