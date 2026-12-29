import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from '../check.mjs';
import { controlsOn } from '../controlsOn.mjs';
import { waitFor } from '../waitFor.mjs';

const SHELL_MS = 60_000;
const NOTE = 'così è in città.txt';
const WORDS = 'Così il totale è zero';
const ENTER = { key: 'Enter', code: 'Enter', number: 13, text: '\r' };

export const useTerminal = async ({ stage }) => {
  const { app, project, pictures, worktree } = stage;
  const { hands, page } = app;
  const file = join(worktree, NOTE);
  await hands.press({ name: /^Terminal$/ });
  await hands.find({ role: 'textbox', name: /^Terminal input$/, timeoutMs: SHELL_MS });
  await hands.find({ role: 'image', name: /^Idle$/, timeoutMs: SHELL_MS });
  await hands.type({
    text: `'${WORDS}' | Out-File -Encoding utf8 '${NOTE}'; Get-Content '${NOTE}'`,
  });
  await hands.key(ENTER);
  await waitFor({
    step: `write ${file} from the terminal`,
    find: () => existsSync(file) && readFileSync(file, 'utf8').includes(WORDS),
    timeoutMs: SHELL_MS,
  });
  await hands.type({ text: 'cmd /c exit 3' });
  await hands.key(ENTER);
  await hands.find({ role: 'image', name: /^Last command failed, exit 3$/, timeoutMs: SHELL_MS });
  await pictures.ofBoth({ page, name: '11-terminal' });
  await hands.press({ name: /^Close shell$/ });
  await hands.press({ name: /^Terminal$/ });
  await waitFor({
    step: 'put the terminal away',
    find: async () =>
      !(await controlsOn({ page })).some(
        ({ role, name }) => role === 'region' && name === 'Terminal',
      ),
    timeoutMs: SHELL_MS,
  });
  check({ isTrue: project.changes() === '', problem: `in the project: ${project.changes()}` });
  return `the shell starts in the worktree, writes ${NOTE} there only, and exit 3 is marked`;
};
