import type { ArgSchema } from '../argSchema';
import type { ArgSpec } from '../argSpec';
import type { RawArg, RawArgs } from '../rawArgs';
import { choiceEntries } from '../resolve/entries/choiceEntries';
import { objectKindOf } from '../resolve/objectKindOf';
import type { ResolvedArgs } from '../resolvedArgs';
import { foldOf } from './foldOf';

type Params = {
  readonly text: string;
  readonly schema: ArgSchema<ResolvedArgs>;
};

export type SlottedPhrase = {
  readonly text: string;
  readonly fixed: RawArgs;
};

type Arg = {
  readonly name: string;
  readonly spec: ArgSpec;
};

type ExampleParams = {
  readonly key: string;
};

type PickParams = {
  readonly key: string;
  readonly open: ReadonlyArray<Arg>;
  readonly spare: ReadonlyArray<Arg>;
};

type ChoiceParams = {
  readonly keys: ReadonlySet<string>;
  readonly spec: ArgSpec;
};

const WORKSPACE_NAMES: ReadonlySet<string> = new Set([
  'northwind',
  'acme',
  'cascadia',
  'harborline',
]);
const REPO_NAMES: ReadonlySet<string> = new Set(['ledgercore', 'notifyrelay', 'paymentsapi']);
const ROLE_NAMES: ReadonlySet<string> = new Set(['reviewer', 'implementer']);
const SCRIPT_NAMES: ReadonlySet<string> = new Set(['test', 'tests', 'build', 'server', 'lint']);
const OTHER_NAMES: ReadonlySet<string> = new Set([
  'robin',
  'hale',
  'webhook',
  'webhooks',
  'wireframe',
  'parquet',
  'appuntamenti',
]);
const DIGITS = /^\d+$/u;
const ISSUE_KEY = /^[a-z]+\d+$/u;
const TEXT_CONNECTORS: { readonly [arg: string]: ReadonlySet<string> } = {
  title: new Set(['to', 'in', 'as', 'into', 'come']),
  text: new Set(['to', 'as', 'come']),
  goal: new Set(['to', 'for', 'per']),
};
const POINTERS: ReadonlySet<string> = new Set([
  'the',
  'this',
  'that',
  'il',
  'lo',
  'la',
  'l',
  'questo',
  'questa',
]);
const WORKSPACE_KINDS = ['workspace'];
const REPO_KINDS = ['project', 'session'];
const NUMBER_KINDS = ['port', 'number', 'pullRequest'];
const ISSUE_KINDS = ['record', 'task'];
const ROLE_KINDS = ['agent'];
const SCRIPT_KINDS = ['script', 'terminalTab'];
const SELF_FILLED: ReadonlySet<string> = new Set([
  'session',
  'ask',
  'question',
  'lead',
  'reviewThread',
]);
const NEVER_IMPLIED: ReadonlySet<string> = new Set([
  'model',
  'place',
  'setting',
  'thing',
  'workflow',
  'file',
]);

type StartParams = {
  readonly words: ReadonlyArray<string>;
  readonly name: string;
};

type SpecParams = {
  readonly spec: ArgSpec;
};

const isRequired = ({ spec }: SpecParams): boolean =>
  spec.isOptional !== true && spec.isScreenDefault !== true;

const isExample = ({ key }: ExampleParams): boolean =>
  WORKSPACE_NAMES.has(key) ||
  REPO_NAMES.has(key) ||
  OTHER_NAMES.has(key) ||
  ROLE_NAMES.has(key) ||
  SCRIPT_NAMES.has(key) ||
  DIGITS.test(key) ||
  (ISSUE_KEY.test(key) && key.length <= 8);

const kindsOf = ({ key }: ExampleParams): ReadonlyArray<string> | null => {
  if (WORKSPACE_NAMES.has(key)) {
    return WORKSPACE_KINDS;
  }
  if (REPO_NAMES.has(key)) {
    return REPO_KINDS;
  }
  if (DIGITS.test(key)) {
    return NUMBER_KINDS;
  }
  if (ROLE_NAMES.has(key)) {
    return ROLE_KINDS;
  }
  if (SCRIPT_NAMES.has(key)) {
    return SCRIPT_KINDS;
  }
  if (ISSUE_KEY.test(key)) {
    return ISSUE_KINDS;
  }
  return null;
};

const argFor = ({ key, open, spare }: PickParams): Arg | null => {
  const kinds = kindsOf({ key });
  if (kinds === null) {
    return open.find((arg) => objectKindOf({ kind: arg.spec.kind }) !== null) ?? null;
  }
  for (const pool of [open, spare]) {
    for (const kind of kinds) {
      const found = pool.find((arg) => arg.spec.kind === kind);
      if (found !== undefined) {
        return found;
      }
    }
  }
  return null;
};

const saidChoiceOf = ({ keys, spec }: ChoiceParams): string | null => {
  const hits = choiceEntries({ choices: spec.choices ?? [] }).filter((entry) =>
    [entry.label, ...entry.secondary].some((name) => {
      const words = name.split(' ').map((word) => foldOf({ text: word }));
      return words.length > 0 && words.every((word) => word !== '' && keys.has(word));
    }),
  );
  const first = hits[0];
  return hits.length === 1 && first !== undefined ? String(first.value) : null;
};

const textStartOf = ({ words, name }: StartParams): number => {
  const lastIndex = words.length - 1;
  const colon = words.findIndex(
    (word, index) => index > 0 && index < lastIndex && word.endsWith(':'),
  );
  if (colon > 0) {
    return colon;
  }
  return words.findIndex(
    (word, index) =>
      index > 0 &&
      index < lastIndex &&
      TEXT_CONNECTORS[name]?.has(foldOf({ text: word })) === true &&
      (name === 'title' || !POINTERS.has(foldOf({ text: words[index + 1] ?? '' }))),
  );
};

export const slottedPhraseOf = ({ text, schema }: Params): SlottedPhrase | null => {
  const words = text.split(' ').filter((word) => word !== '');
  const said = new Set(
    words.filter((word) => word.startsWith('{')).map((word) => word.slice(1, -1)),
  );
  const sayable = Object.entries(schema).filter(([, spec]) => spec.fromScreen === undefined);
  let open: Array<Arg> = sayable
    .filter(([name, spec]) => isRequired({ spec }) && !said.has(name))
    .map(([name, spec]) => ({ name, spec }));
  let spare: Array<Arg> = sayable
    .filter(
      ([name, spec]) =>
        spec.isOptional === true && spec.isScreenDefault !== true && !said.has(name),
    )
    .map(([name, spec]) => ({ name, spec }));
  const fixed: { [name: string]: RawArg } = {};
  const texts = sayable
    .filter(([name, spec]) => spec.kind === 'text' && !said.has(name))
    .map(([name, spec]) => ({ name, spec }));
  const textArg = texts[0];
  const head = [...words];
  if (texts.length === 1 && textArg !== undefined) {
    const at = textStartOf({ words: head, name: textArg.name });
    if (at > 0) {
      head.splice(at + 1, head.length - at - 1, `{${textArg.name}}`);
      open = open.filter((arg) => arg.name !== textArg.name);
    }
  }
  const out: Array<string> = [];
  for (const word of head) {
    if (word.startsWith('{')) {
      out.push(word);
      continue;
    }
    const key = foldOf({ text: word });
    const target = isExample({ key }) ? argFor({ key, open, spare }) : null;
    if (target === null) {
      out.push(word);
      continue;
    }
    if (out.at(-1) !== `{${target.name}}`) {
      out.push(`{${target.name}}`);
    }
    open = open.filter((arg) => arg.name !== target.name);
    spare = spare.filter((arg) => arg.name !== target.name);
  }
  const keys = new Set(out.map((word) => foldOf({ text: word })));
  for (const arg of open.filter((item) => (item.spec.choices ?? []).length > 0)) {
    const choice = saidChoiceOf({ keys, spec: arg.spec });
    if (choice !== null) {
      fixed[arg.name] = choice;
      open = open.filter((item) => item.name !== arg.name);
    }
  }
  const isMissing = open.some((arg) => objectKindOf({ kind: arg.spec.kind }) === null);
  const implied = open.filter((arg) => !SELF_FILLED.has(arg.spec.kind));
  const isUnsure = implied.length > 1 || implied.some((arg) => NEVER_IMPLIED.has(arg.spec.kind));
  return isMissing || isUnsure ? null : { text: out.join(' '), fixed };
};
