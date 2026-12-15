type Params = {
  readonly code: string | null;
};

const LANGUAGE_NAMES: Readonly<Record<string, string>> = {
  auto: 'Auto',
  en: 'English',
  it: 'Italian',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
};

export const languageNameOf = ({ code }: Params): string | null => {
  if (code === null) {
    return null;
  }
  return LANGUAGE_NAMES[code.toLowerCase()] ?? null;
};
