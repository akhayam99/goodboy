import { setSetting } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../src/shared/lib/db';
import expected from './expected.json';

const RESULT_KEY = 'smoke.result';
const POLL_MS = 100;
const STEP_TIMEOUT_MS = 60_000;
const PAGE_TEXT_LIMIT = 2000;

type FindParams<T> = {
  readonly step: string;
  readonly find: () => T | null;
};

const waitFor = async <T>({ step, find }: FindParams<T>): Promise<T> => {
  const deadline = Date.now() + STEP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const found = find();
    if (found !== null) {
      return found;
    }
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
  throw new Error(`timed out at: ${step}`);
};

type ButtonParams = {
  readonly name: RegExp;
};

const SETUP = '[role="dialog"][aria-label="Goodboy setup"]';

const textOf = (node: Node): string => {
  if (node instanceof Element && node.getAttribute('aria-hidden') === 'true') {
    return '';
  }
  return node instanceof Text ? node.data : [...node.childNodes].map(textOf).join('');
};

const nameOf = (element: Element): string =>
  (element.getAttribute('aria-label') ?? textOf(element)).trim();

const enabledButton = ({ name }: ButtonParams): HTMLButtonElement | null =>
  [...document.querySelectorAll<HTMLButtonElement>(`${SETUP} button:not([role], :disabled)`)].find(
    (button) => name.test(nameOf(button)),
  ) ?? null;

const press = async ({ name }: ButtonParams): Promise<void> => {
  const button = await waitFor({
    step: `press the button ${name.source}`,
    find: () => enabledButton({ name }),
  });
  button.click();
};

type FillParams = {
  readonly label: string;
  readonly text: string;
};

const fill = async ({ label, text }: FillParams): Promise<void> => {
  const field = await waitFor({
    step: `fill ${label}`,
    find: () =>
      document.querySelector<HTMLTextAreaElement>(
        `${SETUP} textarea[aria-label="${label}"]:not(:disabled)`,
      ),
  });
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  setter?.call(field, text);
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

const drive = async (): Promise<void> => {
  await press({ name: new RegExp(`^Use ${expected.workspace}`) });
  await fill({ label: 'Your task', text: expected.goal });
  await press({ name: /^Start/ });
  await waitFor({
    step: 'read the reply on screen',
    find: () => (document.body.innerText.includes(expected.reply) ? true : null),
  });
};

const outcomeOf = async (): Promise<string> => {
  try {
    await drive();
    return 'ok';
  } catch (error: unknown) {
    return `${formatError(error)}\n${document.body.innerText.slice(0, PAGE_TEXT_LIMIT)}`;
  }
};

void outcomeOf().then((value) => setSetting(tauriDatabase, RESULT_KEY, value));
