import { tintClasses, type TrailSegmentModel } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';

type Params = {
  readonly workspaceName: string;
  readonly onOpenWorkspace: () => void;
  readonly onOpenList: () => void;
};

export const workflowsTrailHead = ({
  workspaceName,
  onOpenWorkspace,
  onOpenList,
}: Params): ReadonlyArray<TrailSegmentModel> => [
  {
    id: 'workspace',
    label: workspaceName,
    icon: CONCEPT_ICONS.workspace,
    iconClassName: tintClasses(CONCEPT_TONE.workspace).icon,
    onSelect: onOpenWorkspace,
  },
  {
    id: 'workflows',
    label: 'Workflows',
    icon: CONCEPT_ICONS.workflows,
    iconClassName: tintClasses(CONCEPT_TONE.workflows).icon,
    onSelect: onOpenList,
  },
];
