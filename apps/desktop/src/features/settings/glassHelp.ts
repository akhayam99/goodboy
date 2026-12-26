import { currentPlatform } from '../../shared/platform';

export const GLASS_LABEL = 'Glass';

const MAC_HELP = 'Your desktop shows through the left column.';

const PLAIN_HELP = 'Menus let the page show through.';

export const GLASS_HELP = currentPlatform() === 'darwin' ? MAC_HELP : PLAIN_HELP;
