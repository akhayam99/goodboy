import { say } from './say.mjs';

export const sayTool = ({ id, name, input, answer, isError = false }) => {
  say({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } });
  say({
    type: 'user',
    message: {
      content: [{ type: 'tool_result', tool_use_id: id, content: answer, is_error: isError }],
    },
  });
};
