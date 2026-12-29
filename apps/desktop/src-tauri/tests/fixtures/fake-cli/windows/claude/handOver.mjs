import { sayEnd } from './sayEnd.mjs';
import { sayText } from './sayText.mjs';

const WORDS = 'An implementer checks every entry with the script.';
const BLOCK = {
  action: 'delegate',
  requestId: 'r1',
  children: [
    {
      role: 'implementer',
      title: 'Check every entry',
      task: 'Check every entry of ledger-core with the script.',
      reason: 'The user asked for the checks.',
      weight: 'standard',
      userAsked: true,
    },
  ],
};

export const handOver = async ({ note }) => {
  note({ did: 'hand over' });
  const text = `${WORDS}\n\n<<auto>>${JSON.stringify(BLOCK)}<</auto>>`;
  await sayText({ text });
  sayEnd({ text });
};
