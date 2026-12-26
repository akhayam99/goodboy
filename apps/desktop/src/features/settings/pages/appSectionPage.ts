import type { FramePage } from '@goodboy/ui';
import type { AppSection } from './appSections';

type Params = {
  readonly section: AppSection;
};

export const appSectionPage = ({ section }: Params): FramePage =>
  section === 'storage' ? 'storage' : 'settings';
