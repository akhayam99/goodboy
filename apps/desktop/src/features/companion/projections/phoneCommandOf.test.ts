// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isShownWholeOnPhone, phoneCommandOf } from './phoneCommandOf';

const FOLDER = '/work/harborline/ledger-core';

type AskParams = {
  readonly command: string;
  readonly folder?: string | null;
};

const sentOf = ({ command, folder = FOLDER }: AskParams) => {
  const ask = { toolName: 'Bash', input: { command }, folder };
  return { text: phoneCommandOf(ask), isWhole: isShownWholeOnPhone(ask) };
};

describe('a command as the phone gets it', () => {
  it.each([
    ['a cd into its own folder', `cd ${FOLDER} && pnpm test`, 'cd . && pnpm test'],
    ['a trailing slash', `cd ${FOLDER}/ && pnpm test`, 'cd ./ && pnpm test'],
    ['an rm of a folder inside', `rm -rf ${FOLDER}/dist`, 'rm -rf ./dist'],
    ['both', `cd ${FOLDER} && rm -rf ${FOLDER}/dist`, 'cd . && rm -rf ./dist'],
    ['a whole path in quotes', `cat "${FOLDER}/my notes.md"`, 'cat "./my notes.md"'],
    ['a script of the folder', `${FOLDER}/run.sh`, './run.sh'],
    ['a cd into a folder inside, last', `cd ${FOLDER}/apps && pnpm test`, 'cd ./apps && pnpm test'],
    ['no path at all', "echo 'a  b' | wc -l", "echo 'a  b' | wc -l"],
  ])('sends %s relative, and whole', (_name, command, text) => {
    expect(sentOf({ command })).toEqual({ text, isWhole: true });
  });

  it('reads a folder with a space only from a path that is all in quotes', () => {
    const folder = '/work/acme corp/ledger-core';
    expect(sentOf({ command: `cd "${folder}" && ls`, folder })).toEqual({
      text: 'cd "." && ls',
      isWhole: true,
    });
    expect(sentOf({ command: 'cd /work/acme\\ corp/ledger-core && ls', folder }).isWhole).toBe(
      false,
    );
  });

  it.each([
    ['the same name outside', 'rm -rf /srv/harborline/ledger-core'],
    ['a folder that starts with the same letters', `rm -rf ${FOLDER}-old/dist`],
    ['a step up', `rm -rf ${FOLDER}/../notify-relay`],
    ['a step up in quotes', `rm -rf "${FOLDER}/../notify-relay"`],
    ['a variable inside', `rm -rf ${FOLDER}/$TARGET`],
    ['a variable in quotes', `rm -rf "${FOLDER}/$TARGET"`],
    ['a command inside', `rm -rf ${FOLDER}/\`cat target\``],
    ['a quote inside', `rm -rf ${FOLDER}/"my notes"`],
    ['a quote that closes early', `rm -rf "${FOLDER}"/dist`],
    ['an escaped space', `rm -rf ${FOLDER}/my\\ notes`],
    ['braces', `rm -rf ${FOLDER}/{.,}./dist`],
    ['a path in a longer text', `echo "see ${FOLDER}/dist"`],
    ['a path after a sign', `OUT=${FOLDER}/dist pnpm build`],
    ['a text sent to a file', `cat <<EOF > notes.md\n${FOLDER}/dist\nEOF`],
    ['a quote with no end', `rm -rf ${FOLDER}/dist "`],
    ['a path after a cd elsewhere', `cd /tmp && rm -rf ${FOLDER}/dist`],
    ['a path after a cd inside', `cd apps && rm -rf ${FOLDER}/dist`],
    ['a path after a cd home', `cd && rm -rf ${FOLDER}/dist`],
    ['a path after -C', `git -C apps add ${FOLDER}/dist`],
    ['a path on another machine', `ssh harborline rm -rf ${FOLDER}/dist`],
  ])('refuses %s', (_name, command) => {
    expect(sentOf({ command }).isWhole).toBe(false);
  });

  it('refuses every path when the folder is not known', () => {
    expect(sentOf({ command: `cd ${FOLDER} && ls`, folder: null }).isWhole).toBe(false);
  });

  it('counts the 400 characters on what is sent', () => {
    expect(sentOf({ command: `cd ${FOLDER} && echo ${'x'.repeat(385)}` }).isWhole).toBe(true);
    expect(sentOf({ command: `echo ${'x'.repeat(396)}` }).isWhole).toBe(false);
  });
});
