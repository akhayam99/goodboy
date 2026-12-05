export type OlderRunStep = {
  readonly name: string;
  readonly status: string;
  readonly outputSummary: string | null;
};

export type OlderRunFacts = {
  readonly id: string;
  readonly workflowName: string;
  readonly title: string | null;
  readonly goal: string | null;
  readonly createdAt: number;
  readonly mode: string;
  readonly outcome: string | null;
  readonly summary: string | null;
  readonly error: string | null;
  readonly reason: string | null;
  readonly steps: ReadonlyArray<OlderRunStep>;
};

type FactsParams = {
  readonly run: OlderRunFacts;
};

type TextParams = {
  readonly text: string | null;
};

type StepParams = {
  readonly step: OlderRunStep;
};

const textOf = ({ text }: TextParams): string => text?.trim() ?? '';

const quoted = ({ text }: TextParams): string =>
  textOf({ text })
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');

export const olderRunTitleOf = ({ run }: FactsParams): string => {
  const name =
    [run.title, run.goal, run.workflowName]
      .map((text) => textOf({ text }))
      .find((text) => text !== '') ?? 'Untitled run';
  return `Older run: ${(name.split('\n')[0] ?? name).slice(0, 120)}`;
};

const stepLines = ({ step }: StepParams): ReadonlyArray<string> => {
  const summary = textOf({ text: step.outputSummary });
  return [`### ${step.name} (${step.status})`, ...(summary === '' ? [] : ['', summary]), ''];
};

type SectionParams = {
  readonly heading: string;
  readonly body: string;
};

const sectionOf = ({ heading, body }: SectionParams): ReadonlyArray<string> =>
  body === '' ? [] : [`## ${heading}`, '', body, ''];

export const olderRunMarkdownOf = ({ run }: FactsParams): string => {
  const outcome = textOf({ text: run.outcome });
  const facts = [
    `- Workflow: ${run.workflowName}`,
    `- Started: ${new Date(run.createdAt).toISOString()}`,
    `- Kind: ${run.mode === 'dynamic' ? 'Orchestrated' : 'Preset'}`,
    ...(outcome === '' ? [] : [`- Outcome: ${outcome}`]),
  ];
  const sections = [
    sectionOf({ heading: 'Goal', body: textOf({ text: run.goal }) }),
    sectionOf({ heading: 'Summary', body: textOf({ text: run.summary }) }),
    sectionOf({
      heading: 'Stopped with',
      body: textOf({ text: run.error }) === '' ? '' : quoted({ text: run.error }),
    }),
    sectionOf({
      heading: 'Reason',
      body: textOf({ text: run.reason }) === '' ? '' : quoted({ text: run.reason }),
    }),
    run.steps.length === 0
      ? []
      : ['## Steps', '', ...run.steps.flatMap((step) => stepLines({ step }))],
  ];
  return [
    `# ${olderRunTitleOf({ run })}`,
    '',
    'This run belongs to the retired run engine. It is kept here as a read only note.',
    '',
    ...facts,
    '',
    ...sections.flat(),
  ]
    .join('\n')
    .trimEnd()
    .concat('\n');
};
