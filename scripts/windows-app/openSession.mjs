const DRAWN_MS = 60_000;

export const openSession = async ({ stage }) => {
  const { hands } = stage.app;
  await hands.press({ name: /^Open Progetti città$/, timeoutMs: DRAWN_MS });
  await hands.press({ name: /^Explain the entry format of ledger-core/, timeoutMs: DRAWN_MS });
};
