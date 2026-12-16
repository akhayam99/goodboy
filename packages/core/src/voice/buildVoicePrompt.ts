import { untrustedBlock } from '../untrustedBlock';
import { contextBlockOf } from './contextBlockOf';
import type {
  VoiceCatalogArg,
  VoiceCatalogEntry,
  VoicePrompt,
  VoicePromptInput,
} from './voiceTypes';

const SYSTEM_RULES = [
  'You turn one sentence a developer said to a desktop coding app into a plan of app commands.',
  'Answer with one JSON object and nothing else: no prose, no code fence.',
  'Shape: {"steps":[{"command":"<command id>","args":{"<arg name>":<value>}}],"clarify":"<question>","notUnderstood":true}. Leave out clarify and notUnderstood when you have steps.',
  'Use only command ids from the catalog, with exactly the arg names the catalog lists for them.',
  'An object arg is what the developer said for it: {"spoken":"<their words>"}. Use {"spoken":"this"} for the object on screen. Use {"from":"stepN"} for the object an earlier step N acted on. Never write an id, a path or a number you did not hear.',
  'A choice arg is one value from its list, written as the value before any name in brackets.',
  'A text arg is the words to use, kept in the language they were said in.',
  'A number arg is a JSON number, or the words said for it.',
  'Leave out an optional arg nobody said.',
  'Several actions make several steps, in the order they were said.',
  'Plan only the actions that were said: never add a step to open, show or prepare something first, the app does that itself.',
  'When one catalog command does everything said (reply and resolve, open a terminal to finish the rebase), plan that one command alone.',
  'Small talk, thanks, or a sentence no command can do: {"steps":[],"notUnderstood":true}.',
  'When one action in the sentence has no command, answer notUnderstood for the whole sentence: never drop part of what was said.',
  'Never ask which session, agent, question, project or other object is meant: write the words said and the app asks when a name fits more than one.',
  'Only when the words fit two different catalog commands equally well: {"steps":[],"clarify":"<one short question in the language of the sentence>"}. A short or casual sentence is not a reason to ask: plan the nearest command that does it.',
  'Prefer a plan to a clarify question: the app shows your plan and waits for a yes before it changes anything.',
  'One action said once is one step: never repeat a step to stand for a count or a distance.',
  'When the sentence names a branch and one command takes a mount or branch object while another takes the session, plan the one that takes the branch.',
  'Never plan words like yes, confirm, cancel, stop or undo: the app handles them itself.',
  'Plan an action on everything only through a catalog command made for that set. Otherwise refuse with notUnderstood.',
  'When the catalog has nearest commands, pick one of them when it fits. Use a command from More commands only when no nearest command does what was said.',
  "A question that asks to know something (what, which, how, is, are, quali, cosa, com'è, a che punto, è verde) is one ask.* command, unless a nearest command opens exactly what is asked (the files an agent changed, who asked a question, how a feature works, where a file is): then plan that command. Never answer it yourself and never turn a question into a change.",
  'For ask.status, thing is {"spoken":"<the words said for it>"} and gloss is the same words in English.',
  'The conversation so far, when given, says what the developer was talking about. When the sentence points back to it (it, that one, its pull request, quella, la sua), write {"spoken":"it"} for that object: the app knows which one was meant.',
].join('\n');

type ArgParams = {
  readonly arg: VoiceCatalogArg;
};

const argLineOf = ({ arg }: ArgParams): string => {
  const optional = arg.isOptional ? '?' : '';
  if (arg.shape === 'choice') {
    const named = arg.choices.map((choice, index) => {
      const label = arg.choiceLabels?.[index] ?? '';
      return label === '' || label.toLowerCase() === choice.toLowerCase()
        ? choice
        : `${choice} (${label})`;
    });
    return `${arg.name}${optional}: one of ${named.join(' | ')}`;
  }
  if (arg.shape === 'object') {
    return `${arg.name}${optional}: ${arg.kind} object`;
  }
  return `${arg.name}${optional}: ${arg.shape}`;
};

type EntryParams = {
  readonly entry: VoiceCatalogEntry;
};

const entryLineOf = ({ entry }: EntryParams): string => {
  const args = entry.args.map((arg) => argLineOf({ arg })).join(', ');
  return `- ${entry.id}(${args}) ${entry.description}`.trimEnd();
};

type CatalogParams = {
  readonly catalog: ReadonlyArray<VoiceCatalogEntry>;
};

const catalogLinesOf = ({ catalog }: CatalogParams): ReadonlyArray<string> => {
  const near = catalog.filter((entry) => entry.isNear === true);
  if (near.length === 0) {
    return ['Catalog:', ...catalog.map((entry) => entryLineOf({ entry }))];
  }
  const more = catalog.filter((entry) => entry.isNear !== true);
  return [
    'Catalog, nearest commands:',
    ...near.map((entry) => entryLineOf({ entry })),
    '',
    'More commands:',
    ...more.map((entry) => entryLineOf({ entry: { ...entry, description: '' } })),
  ];
};

export const buildVoicePrompt = ({
  catalog,
  screen,
  utterance,
  language,
  context,
}: VoicePromptInput): VoicePrompt => {
  const titles =
    screen.titles.length === 0
      ? 'Nothing named on screen.'
      : untrustedBlock({ source: 'titles on screen', text: screen.titles.join('\n') });
  const userMessage = [
    ...catalogLinesOf({ catalog }),
    '',
    `Place on screen: ${screen.place}`,
    titles,
    '',
    ...contextBlockOf({ context }),
    `Language: ${language ?? 'unknown'}`,
    `Sentence: ${JSON.stringify(utterance)}`,
  ].join('\n');
  return { systemPrompt: SYSTEM_RULES, userMessage };
};
