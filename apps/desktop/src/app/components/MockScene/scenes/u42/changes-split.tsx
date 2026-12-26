import type { ComponentType } from 'react';
import { CTX_PATCH } from '../brand/contextDiffPatch';
import { CHANGES_MIXED_PATCH } from './changesMixedPatch';
import { CHANGES_300_FILES_PATCH } from './changesSplitPatch';
import { ChangesSplitScene } from './ChangesSplitScene';
import { NotCommittedScene } from './NotCommittedScene';

export const U42_CHANGES_SPLIT_SCENES: Readonly<Record<string, ComponentType>> = {
  'changes-3-files': () => <ChangesSplitScene patch={CTX_PATCH} theme="light" />,
  'changes-3-files-dark': () => <ChangesSplitScene patch={CTX_PATCH} theme="dark" />,
  'changes-300-files': () => <ChangesSplitScene patch={CHANGES_300_FILES_PATCH} theme="light" />,
  'changes-300-files-mixed': () => <ChangesSplitScene patch={CHANGES_MIXED_PATCH} theme="light" />,
  'changes-not-committed': () => <NotCommittedScene />,
  'changes-commit-refused': () => <NotCommittedScene isRefused />,
  'changes-300-files-dark': () => (
    <ChangesSplitScene patch={CHANGES_300_FILES_PATCH} theme="dark" />
  ),
};
