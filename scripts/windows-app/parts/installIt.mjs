import { execFileSync } from 'node:child_process';
import { agentProgramOf } from '../agentProgramOf.mjs';
import { check } from '../check.mjs';
import { installationOf } from '../installationOf.mjs';

const NAME = 'Goodboy';
const INSTALL_MS = 180_000;

const checkAgentProgram = ({ installed }) => {
  const program = agentProgramOf({ folder: installed.folder });
  check({ isTrue: program !== null, problem: 'the program agents call is not installed' });
  const { files, name, version, help } = program;
  check({ isTrue: files.length === 1, problem: `beside that program: ${files.join(', ')}` });
  check({
    isTrue: name === NAME && version === installed.version,
    problem: `that program says it is ${name} ${version}`,
  });
  check({ isTrue: help.includes('goodboy query linear'), problem: `its help says: ${help}` });
};

export const installIt = async ({ stage }) => {
  execFileSync(stage.setup, ['/S'], { timeout: INSTALL_MS });
  const installed = installationOf({ name: NAME });
  check({ isTrue: installed !== null, problem: 'the system lists no installed app' });
  check({ isTrue: installed.isForOnePerson, problem: 'the app is not installed for one person' });
  check({ isTrue: installed.app !== null, problem: `no app in ${installed.files.join(', ')}` });
  checkAgentProgram({ installed });
  stage.installed = installed;
  return `installed for one person: ${installed.version}, ${installed.files.join(', ')}`;
};
