import { CHECK_INPUT } from './checkInput.mjs';
import { sayEnd } from './sayEnd.mjs';
import { sayText } from './sayText.mjs';
import { sayTool } from './sayTool.mjs';

const WAITING = 'The checks need your OK first.';

export const askFirst = async ({ note }) => {
  const id = `toolu_check_${process.pid}`;
  sayTool({
    id,
    name: 'Bash',
    input: CHECK_INPUT,
    answer: 'This command requires approval',
    isError: true,
  });
  note({ did: 'ask' });
  await sayText({ text: WAITING });
  sayEnd({
    text: WAITING,
    denials: [{ tool_name: 'Bash', tool_use_id: id, tool_input: CHECK_INPUT }],
  });
};
