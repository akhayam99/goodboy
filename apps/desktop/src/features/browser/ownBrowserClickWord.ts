import { formatCombo } from '../../shared/keyboard/formatCombo';

export const ownBrowserClickWord = (): string => `${formatCombo({ combo: 'cmd' })}-click`;
