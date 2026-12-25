import type { PageTabOption } from '@goodboy/ui';
import { NAMES } from '../../shared/utils/names';

export type AccountsTab = 'providers' | 'calendar' | 'mail' | 'integrations';

export const ACCOUNTS_TABS: ReadonlyArray<PageTabOption<AccountsTab>> = [
  { value: 'providers', label: NAMES.providers },
  { value: 'calendar', label: NAMES.calendar },
  { value: 'mail', label: NAMES.mail },
  { value: 'integrations', label: NAMES.integrations },
];
