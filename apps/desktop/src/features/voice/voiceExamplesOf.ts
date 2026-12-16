export type VoiceExample = {
  readonly phrase: string;
  readonly language: string;
};

export type VoiceExampleArea = {
  readonly area: string;
  readonly examples: ReadonlyArray<VoiceExample>;
};

type Params = {
  readonly goal: string | null;
  readonly project: string | null;
};

const MAX_EXAMPLES = 6;

export const voiceExamplesOf = ({ goal, project }: Params): ReadonlyArray<VoiceExampleArea> => {
  const questions: ReadonlyArray<VoiceExample> = [
    { phrase: 'cosa mi aspetta', language: 'it' },
    { phrase: 'what is running', language: 'en' },
    ...(goal === null ? [] : [{ phrase: `a che punto è ${goal}`, language: 'it' }]),
    { phrase: 'cosa ho oggi', language: 'it' },
  ];
  const room = MAX_EXAMPLES - questions.length;
  const actions: ReadonlyArray<VoiceExample> = [
    ...(goal === null ? [] : [{ phrase: `open the ${goal} session`, language: 'en' }]),
    ...(project === null
      ? []
      : [{ phrase: `nuova sessione su ${project} per aggiungere i test`, language: 'it' }]),
  ].slice(0, room);
  const looks: ReadonlyArray<VoiceExample> = [
    { phrase: 'switch to the light theme', language: 'en' },
  ].slice(0, Math.max(0, room - actions.length));
  return [
    { area: 'questions', examples: questions },
    ...(actions.length > 0 ? [{ area: 'sessions', examples: actions }] : []),
    ...(looks.length > 0 ? [{ area: 'look', examples: looks }] : []),
  ];
};
