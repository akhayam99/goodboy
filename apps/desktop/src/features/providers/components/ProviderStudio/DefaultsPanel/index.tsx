import { PageGuideButton } from '../../../../../features/help/PageGuideButton';
import type { WorkspaceId } from '@goodboy/types';
import { PaneShell } from '@goodboy/ui';
import { NAMES } from '../../../../../shared/utils/names';
import { DefaultsBands } from './DefaultsBands';
import { SETTINGS_PANE_ENTRY } from '../../../../settings/components/SettingsStudio/settingsPaneEntry';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly scopeLabel?: string | null;
  readonly focusSection?: string;
};

export const DefaultsPanel = ({ workspaceId, scopeLabel = null }: Props) => (
  <PaneShell
    scroll="body"
    animationClassName={SETTINGS_PANE_ENTRY}
    title={NAMES.models}
    guide={<PageGuideButton />}
    meta={scopeLabel ?? undefined}
  >
    <DefaultsBands workspaceId={workspaceId} />
  </PaneShell>
);
