import type { BrowserTab } from '../../store/slices/browser/types';
import { hostOf } from './hostOf';

type Params = {
  readonly tab: BrowserTab;
};

export const savedTitleOf = ({ tab }: Params): string =>
  tab.title === '' ? hostOf({ url: tab.url }) : tab.title;
