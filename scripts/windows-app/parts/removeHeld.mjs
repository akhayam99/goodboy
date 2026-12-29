import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { check } from '../check.mjs';
import { holdFile } from '../holdFile.mjs';
import { waitFor } from '../waitFor.mjs';

const REMOVE_MS = 60_000;
const IN_USE = 'a program is using this folder, so it stayed';
const SEARCH = 'Worktrees in ledger-core';

const removeOnScreen = async ({ hands }) => {
  await hands.press({ name: /^Remove worktree: /, timeoutMs: REMOVE_MS });
  await hands.press({ name: /^Remove( folder)?$/ });
};

export const removeHeld = async ({ stage }) => {
  const { app, project, pictures, worktree } = stage;
  const { hands, page } = app;
  const before = readdirSync(worktree, { recursive: true }).sort();
  const held = await holdFile({ file: join(worktree, 'README.md') });
  try {
    await hands.press({ name: /^Search or run/ });
    await hands.write({ role: 'combobox', name: /./, text: SEARCH });
    await hands.press({ role: 'option', name: /^Worktrees in ledger-core/ });
    await removeOnScreen({ hands });
    await hands.sees({ text: IN_USE, timeoutMs: REMOVE_MS });
    await pictures.ofBoth({ page, name: '14-folder-in-use' });
  } finally {
    await held.letGo();
  }
  const after = readdirSync(worktree, { recursive: true }).sort();
  check({
    isTrue: JSON.stringify(after) === JSON.stringify(before),
    problem: `the held folder changed from ${before.join(', ')} to ${after.join(', ')}`,
  });
  check({
    isTrue: project.worktrees().includes(worktree),
    problem: `git forgot ${worktree}: ${project.worktrees().join(', ')}`,
  });
  await removeOnScreen({ hands });
  await waitFor({
    step: `remove ${worktree}`,
    find: () => !existsSync(worktree) && !project.worktrees().includes(worktree),
    timeoutMs: REMOVE_MS,
  });
  await pictures.ofBoth({ page, name: '15-folder-removed' });
  return `the app says ${worktree} is in use and leaves it whole, then removes it once it is free`;
};
