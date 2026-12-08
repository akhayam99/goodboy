import { OpenWithBand } from './OpenWithBand';
import { RepoCheckBand } from './RepoCheckBand';
import { TerminalBand } from './TerminalBand';

export const AppDevToolsSection = () => (
  <div className="flex flex-col gap-section">
    <OpenWithBand />

    <TerminalBand />

    <RepoCheckBand />
  </div>
);
