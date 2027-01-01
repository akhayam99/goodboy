import { Eyebrow } from '@goodboy/ui';
import { SettingsNavRow } from '../../../../shared/components/SettingsNavRow';
import { openWorkspacePage } from '../../../workspace/openWorkspacePage';
import { WORKSPACE_SETTINGS_PAGES } from '../../../workspace/workspaceSettingsPages';

type Props = {
  readonly name: string;
};

export const SettingsRailWorkspaceGroup = ({ name }: Props) => (
  <div data-settings-group="workspace" className="flex flex-col gap-tight">
    <Eyebrow label={`For ${name}`} className="px-2" />
    <ul aria-label={`${name} settings`} className="flex flex-col gap-0.5">
      {WORKSPACE_SETTINGS_PAGES.map((page) => (
        <li key={page.section}>
          <SettingsNavRow
            label={page.label}
            hint="Opens in Workspace"
            onClick={() => openWorkspacePage({ section: page.section })}
          />
        </li>
      ))}
    </ul>
  </div>
);
