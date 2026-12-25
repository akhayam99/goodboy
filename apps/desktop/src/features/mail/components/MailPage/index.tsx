import { PaneShell } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../../shared/utils/names';
import { PageGuideButton } from '../../../help/PageGuideButton';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const MailPage = ({ workspaceId }: Props) => (
  <StudioDetail>
    <PaneShell page="mail" title={NAMES.mail} guide={<PageGuideButton />}>
      <div data-mail-page={workspaceId} />
    </PaneShell>
  </StudioDetail>
);
