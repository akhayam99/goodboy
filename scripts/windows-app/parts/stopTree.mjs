import { askInChat } from '../askInChat.mjs';
import { startThree } from '../startThree.mjs';
import { waitGone } from '../waitGone.mjs';

const GONE_MS = 5_000;

export const stopTree = async ({ stage }) => {
  const { app, pictures } = stage;
  const { hands, page } = app;
  const ids = await startThree({ stage, ask: askInChat });
  await hands.sees({ text: 'Writing the answer' });
  await pictures.ofBoth({ page, name: '09-working' });
  await hands.press({ name: /^Stop( run)?$/ });
  await waitGone({ step: 'end the whole tree', ids, timeoutMs: GONE_MS });
  await hands.find({ role: 'button', name: /^Add to message$/ });
  await pictures.ofBoth({ page, name: '10-stopped' });
  return `an agent, its child and its grandchild are gone after Stop: ${ids.join(', ')}`;
};
