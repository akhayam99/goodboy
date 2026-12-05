type Params = Readonly<{
  title: string;
  sourceText: string;
  hint: string;
}>;

export const regenerateRequestOf = ({ title, sourceText, hint }: Params): string => {
  const trimmed = hint.trim();
  const ask =
    trimmed === ''
      ? 'Write the report again from the same evidence, as one complete report.'
      : `Write the report again from the same evidence, as one complete report. Change this: ${trimmed}`;
  return [ask, '', `Current report, titled "${title}":`, '', sourceText].join('\n');
};
