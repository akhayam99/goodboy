import { isOffered } from '../../shared/platform/isOffered';

export const GLASS_LABEL = 'Glass';

const MAC_HELP = 'Your desktop shows through the left column.';

const PLAIN_HELP = 'Menus let the page show through.';

export const GLASS_HELP = isOffered({ thing: 'desktopGlass' }) ? MAC_HELP : PLAIN_HELP;
