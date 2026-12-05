import { Button } from '@goodboy/ui';
import { toggleBrowserDock } from '../../../../browser/toggleBrowserDock';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import { SettingRow } from '../SettingRow';

const LABEL = 'Clear browser data';
const HELP = "Use the browser's ⋯ menu. It picks this site or everything.";
const OPEN = 'Open the browser';

export const WorkspaceBrowserDataRow = () => (
  <SettingRow label={LABEL} rowKey="clear-browser-data" help={HELP}>
    <Button
      variant="ghost"
      size="sm"
      intent={actionIntentOf({ verb: OPEN })}
      onClick={() => toggleBrowserDock({ isToggle: false })}
    >
      {OPEN}
    </Button>
  </SettingRow>
);
