type Params = Readonly<{
  hint: string;
  chip: string;
}>;

export const hintWithChip = ({ hint, chip }: Params): string => {
  const trimmed = hint.trim();
  if (trimmed === '') {
    return chip;
  }
  if (trimmed.split('. ').includes(chip) || trimmed === chip) {
    return trimmed;
  }
  return `${trimmed}. ${chip}`;
};
