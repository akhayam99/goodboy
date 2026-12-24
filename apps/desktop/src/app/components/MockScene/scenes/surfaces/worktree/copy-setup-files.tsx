import type { ComponentType } from 'react';
import { CopySetupFilesScene } from './CopySetupFilesScene';

export const COPY_SETUP_FILES_SCENES: Readonly<Record<string, ComponentType>> = {
  'copy-setup-files-menu': () => <CopySetupFilesScene step="menu" />,
  'copy-setup-files-done': () => <CopySetupFilesScene step="copied" />,
};
