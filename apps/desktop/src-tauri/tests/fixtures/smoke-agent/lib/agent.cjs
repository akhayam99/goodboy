const PROMPT = 'ledger-core';
let received = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  received += chunk;
  if (!/[\r\n]/.test(received)) {
    return;
  }
  const isPrompt = received.trim() === PROMPT;
  const line = isPrompt ? `goodboy-smoke-turn-ok ${PROMPT}` : 'goodboy-smoke-turn-bad';
  process.stdout.write(`${line}\r\n`, () => process.exit(isPrompt ? 0 : 4));
});
