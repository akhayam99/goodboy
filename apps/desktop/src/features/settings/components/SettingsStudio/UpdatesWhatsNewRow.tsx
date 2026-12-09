import { Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { openChangelogStudio } from '../../../changelog/openChangelogStudio';
import { SettingRow } from './SettingRow';

export const UpdatesWhatsNewRow = () => (
  <SettingRow label={NAMES.whatsNew} help="Changes in each version.">
    <Button variant="secondary" size="sm" onClick={openChangelogStudio}>
      Open
    </Button>
  </SettingRow>
);
