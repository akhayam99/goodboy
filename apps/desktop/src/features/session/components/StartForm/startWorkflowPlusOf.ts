import type { MenuEntry } from '@goodboy/ui';
import type { Workflow } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import { workflowRolesOf } from './workflowRolesOf';

type UseParams = {
  readonly workflow: Workflow;
};

type Params = {
  readonly presets: ReadonlyArray<Workflow>;
  readonly takenId: string | null;
  readonly onUse: (params: UseParams) => void;
};

type SelectParams = Pick<Params, 'presets' | 'onUse'>;

const selectOf =
  ({ presets, onUse }: SelectParams) =>
  (choice: string | null): void => {
    const workflow = presets.find((preset) => preset.id === choice);
    if (workflow !== undefined) {
      onUse({ workflow });
    }
  };

export const startWorkflowPlusOf = ({
  presets,
  takenId,
  onUse,
}: Params): ReadonlyArray<MenuEntry> => [
  {
    kind: 'item',
    key: 'use-workflow',
    label: START_KIND_COPY.useWorkflow,
    icon: CONCEPT_ICONS.workflows,
    isDisabled: presets.length === 0,
    ...(presets.length === 0 && { description: START_KIND_COPY.noWorkflows }),
    choices: presets.map((workflow) => ({
      id: workflow.id,
      label: workflow.name,
      isCurrent: workflow.id === takenId,
      description: workflow.description.trim() === '' ? null : workflow.description.trim(),
      hint: workflowRolesOf({ workflow }),
    })),
    onSelect: selectOf({ presets, onUse }),
  },
];
