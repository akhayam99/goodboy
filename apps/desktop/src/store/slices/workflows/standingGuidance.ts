import { NAMES } from '../../../shared/utils/names';

type RunSectionParams = {
  readonly text: string;
};

export const runGuidanceSection = ({ text }: RunSectionParams): string => {
  const trimmed = text.trim();
  return trimmed === '' ? '' : `**${NAMES.guidance}**\n${trimmed}`;
};
