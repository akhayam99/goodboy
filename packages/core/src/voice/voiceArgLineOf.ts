import type { VoiceCatalogArg } from './voiceTypes';

type Params = {
  readonly arg: VoiceCatalogArg;
};

export const voiceArgLineOf = ({ arg }: Params): string => {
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
