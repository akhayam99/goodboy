const ABOUT_YOU_SECTIONS: ReadonlySet<string> = new Set(['about-you', 'profile']);

type Params = {
  readonly section?: string | null;
};

export const isAboutYouSection = ({ section }: Params): boolean =>
  section != null && ABOUT_YOU_SECTIONS.has(section);
