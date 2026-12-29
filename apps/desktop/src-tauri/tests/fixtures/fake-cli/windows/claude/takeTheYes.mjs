import { spawnSync } from 'node:child_process';
import { CHECK_INPUT } from './checkInput.mjs';
import { sayEnd } from './sayEnd.mjs';
import { sayText } from './sayText.mjs';
import { sayTool } from './sayTool.mjs';

const ALLOWED = '"permissionDecision":"allow"';

const CLOSING = /<<step-done id="[^"]+">>/;

const answerOf = ({ hook, id }) => {
  const { status, stdout, stderr, error } = spawnSync(hook.command, hook.args, {
    encoding: 'utf8',
    timeout: hook.timeout * 1000,
    windowsHide: true,
    input: JSON.stringify({
      session_id: `sess-northwind-${process.pid}`,
      cwd: process.cwd(),
      permission_mode: 'default',
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: CHECK_INPUT,
      tool_use_id: id,
    }),
  });
  return { status, stdout, stderr, problem: error?.message ?? null };
};

export const takeTheYes = async ({ note, hook, prompt }) => {
  const id = `toolu_again_${process.pid}`;
  const answers = [answerOf({ hook, id }), answerOf({ hook, id: `${id}_twice` })];
  note({ did: 'take the yes', hook, answers });
  const isAllowed = answers[0].stdout?.includes(ALLOWED) === true;
  sayTool({
    id,
    name: 'Bash',
    input: CHECK_INPUT,
    answer: isAllowed ? '48 entries checked' : 'This command requires approval',
    isError: !isAllowed,
  });
  const said = isAllowed ? 'All 48 entries balance.' : 'The checks did not run.';
  const closing = prompt.match(CLOSING)?.[0] ?? '';
  const text = `<<outcome>>${said}<</outcome>>\n\n${closing}`;
  await sayText({ text });
  sayEnd({ text });
};
