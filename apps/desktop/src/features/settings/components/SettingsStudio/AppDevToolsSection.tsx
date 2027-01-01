import { Band } from '@goodboy/ui';
import { WorktreePlaceRow } from '../../../storage/components/StoragePage/WorktreePlaceRow';
import { OpenWithBand } from './OpenWithBand';
import { RepoCheckBand } from './RepoCheckBand';
import { TerminalBand } from './TerminalBand';

export const AppDevToolsSection = () => (
  <div className="flex flex-col gap-section">
    <OpenWithBand />
    <RepoCheckBand />
    <Band inset="content" label="Worktrees" headingLevel={2}>
      <WorktreePlaceRow />
    </Band>
    <TerminalBand />
  </div>
);
