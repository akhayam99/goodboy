import { SECRET_WORDS } from '../../../shared/dictation/SECRET_WORDS';

type Params = {
  readonly text: string;
};

const SAID_SECRETS: ReadonlySet<string> = new Set([
  'pin',
  'iban',
  'chiave',
  'chiavi',
  'segreto',
  'segreta',
  'segreti',
  'segrete',
  'credenziale',
  'credenziali',
  'clave',
  'claves',
  'contrase\u00f1a',
  'secreto',
  'secreta',
  'cl\u00e9',
  'cl\u00e9s',
  'passe',
  'passwort',
  'kennwort',
  'schl\u00fcssel',
  'geheimnis',
]);

const isSecretWord = ({ text }: Params): boolean =>
  SECRET_WORDS.has(text) || SAID_SECRETS.has(text);

export const namesSecret = ({ text }: Params): boolean => {
  const words = text
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}]+/u);
  return words.some(
    (word, index) =>
      isSecretWord({ text: word }) || isSecretWord({ text: `${word}${words[index + 1] ?? ''}` }),
  );
};
