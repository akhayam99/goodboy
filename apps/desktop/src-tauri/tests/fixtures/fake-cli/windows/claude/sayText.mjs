import { say } from './say.mjs';

const BETWEEN_WORDS_MS = 120;

const sayEvent = (event) => say({ type: 'stream_event', event });

export const sayText = async ({ text }) => {
  sayEvent({ type: 'message_start' });
  sayEvent({ type: 'content_block_start' });
  for (const word of text.split(/(?<= )/)) {
    sayEvent({ type: 'content_block_delta', delta: { type: 'text_delta', text: word } });
    await new Promise((done) => setTimeout(done, BETWEEN_WORDS_MS));
  }
  sayEvent({ type: 'content_block_stop' });
  say({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
};
