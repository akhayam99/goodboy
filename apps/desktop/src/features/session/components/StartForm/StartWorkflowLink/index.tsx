import { ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { ComposerSettingTrigger } from '../../../../../shared/components/ComposerSurface/ComposerSettingTrigger';
import { LEAD_AND_WORKFLOWS } from '../../../../settings/workflowsPage';
import { openWorkflowsPage } from '../../../../settings/openWorkflowsPage';

type Props = {
  readonly isDisabled: boolean;
};

const Icon = CONCEPT_ICONS.workflows;

export const StartWorkflowLink = ({ isDisabled }: Props) => (
  <ComposerSettingTrigger
    name={`Open ${LEAD_AND_WORKFLOWS} settings`}
    isOpen={false}
    isLink
    isDisabled={isDisabled}
    icon={<Icon size={ICON_SIZE.row} aria-hidden />}
    onClick={openWorkflowsPage}
  >
    Workflow: Default
  </ComposerSettingTrigger>
);
