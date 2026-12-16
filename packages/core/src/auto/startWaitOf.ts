import { doubtsOfLevel, type AutoLevel } from './level';
import { LEAD_PERMISSION_PRESETS } from './permissions';
import { isAutoWriterRole, type AutoDelegationRole } from './roles';

export type StartWait = 'start' | 'ask';

type Params = Readonly<{
  level: AutoLevel;
  role: AutoDelegationRole;
  isProposal: boolean;
  isQuestion: boolean;
}>;

export const startWaitOf = ({ level, role, isProposal, isQuestion }: Params): StartWait => {
  const preset = LEAD_PERMISSION_PRESETS[level];
  const row = isAutoWriterRole({ role }) ? preset.startWriters : preset.startReaders;
  if (row === 'ask' || isQuestion) {
    return 'ask';
  }
  if (isProposal && doubtsOfLevel({ level }) !== 'agentOnly') {
    return 'ask';
  }
  return 'start';
};
