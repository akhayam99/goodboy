import { fieldNameOf } from './fieldNameOf';
import { textControlOf } from './textControlOf';

type Params = {
  readonly element: HTMLElement;
};

type WordsParams = {
  readonly text: string;
};

const SPOKEN_TYPES: ReadonlySet<string> = new Set(['text', 'search']);
const SPOKEN_INPUT_MODES: ReadonlySet<string> = new Set(['', 'text', 'search']);
const REFUSED_PLACES = '[data-no-dictation], .xterm';
const KEY_HOLDER = 'form, section, fieldset, dialog, [role="dialog"], [role="group"]';
const SECRET_WORDS: ReadonlySet<string> = new Set([
  'key',
  'keys',
  'apikey',
  'token',
  'tokens',
  'secret',
  'secrets',
  'password',
  'passphrase',
  'passcode',
  'credential',
  'credentials',
  'pat',
]);
const ADDRESS_WORDS: ReadonlySet<string> = new Set(['url', 'urls', 'link', 'email']);

const nameWordsOf = ({ text }: WordsParams): ReadonlyArray<string> =>
  text
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u);

const isSecret = ({ element }: Params): boolean => {
  const texts = [
    fieldNameOf({ element }),
    element.getAttribute('placeholder') ?? '',
    element.getAttribute('name') ?? '',
    element.getAttribute('autocomplete') ?? '',
    element.id,
  ];
  const isNamed = texts.some((text) =>
    nameWordsOf({ text }).some((word) => SECRET_WORDS.has(word)),
  );
  const holder = element.closest(KEY_HOLDER);
  return isNamed || (holder?.querySelector('input[type="password"]') ?? null) !== null;
};

const isAddress = ({ element }: Params): boolean => {
  if (!(element instanceof HTMLInputElement)) {
    return false;
  }
  return (
    element.placeholder.startsWith('https://') ||
    nameWordsOf({ text: fieldNameOf({ element }) }).some((word) => ADDRESS_WORDS.has(word))
  );
};

const isWritable = ({ element }: Params): boolean => {
  if (element.getAttribute('aria-disabled') === 'true') {
    return false;
  }
  if (element.getAttribute('aria-readonly') === 'true') {
    return false;
  }
  const control = textControlOf({ element });
  if (control === null) {
    return element.isContentEditable || element.getAttribute('contenteditable') === 'true';
  }
  return !control.disabled && !control.readOnly;
};

export const takesDictation = ({ element }: Params): boolean => {
  if (!isWritable({ element }) || element.closest(REFUSED_PLACES) !== null) {
    return false;
  }
  if (element instanceof HTMLInputElement && !SPOKEN_TYPES.has(element.type)) {
    return false;
  }
  if (!SPOKEN_INPUT_MODES.has(element.getAttribute('inputmode') ?? '')) {
    return false;
  }
  return fieldNameOf({ element }) !== '' && !isSecret({ element }) && !isAddress({ element });
};
