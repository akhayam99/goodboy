import { openRunDefaults } from '../settings/openRunDefaults';
import { openWorkspacePage } from '../workspace/openWorkspacePage';
export const PERMISSIONS_SECTION_ID = 'permissions';

type Params = {
  readonly part?: 'default' | 'rules';
};

export const openPermissionSettings = ({ part = 'default' }: Params = {}) => {
  if (part === 'default') {
    openRunDefaults();
    return;
  }
  openWorkspacePage({ section: PERMISSIONS_SECTION_ID });
};
