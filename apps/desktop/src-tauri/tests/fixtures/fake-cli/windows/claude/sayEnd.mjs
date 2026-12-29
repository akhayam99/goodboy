import { say } from './say.mjs';

export const sayEnd = ({ text, denials = [] }) =>
  say({
    type: 'result',
    subtype: 'success',
    is_error: false,
    result: text,
    total_cost_usd: 0.0123,
    usage: { input_tokens: 120, output_tokens: 48 },
    permission_denials: denials,
  });
