const DRAWN_MS = 60_000;
const SESSION = /^Explain the entry format of ledger-core/;

export const openSession = async ({ stage }) => {
  const { hands } = stage.app;
  await hands.press({ name: /^Open Progetti città$/, timeoutMs: DRAWN_MS });
  await hands.press({ name: SESSION, timeoutMs: DRAWN_MS });
  await hands.find({ role: 'heading', name: SESSION, timeoutMs: DRAWN_MS });
};
