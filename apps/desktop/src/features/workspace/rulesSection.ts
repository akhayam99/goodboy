import { NAMES } from '../../shared/utils/names';

export const RULES_SECTIONS = [
  {
    id: 'about-you',
    label: 'About you',
    question: 'What agents know about you. A new workspace starts with the same answers.',
  },
  {
    id: 'instructions',
    label: 'Instructions',
    question: 'What every agent here should always do.',
  },
  {
    id: 'initiative',
    label: NAMES.initiative,
    question: 'How far agents go before they ask you.',
  },
  {
    id: 'permissions',
    label: NAMES.permissions,
    question: 'What agents may use, ask about or never touch.',
  },
  {
    id: 'branches',
    label: NAMES.branches,
    question: 'How branches are named, and what is left after a merge.',
  },
  {
    id: 'review-replies',
    label: NAMES.repliesAndCommits,
    question: 'How agents answer a review for you.',
  },
] as const;

type RulesSectionEntry = (typeof RULES_SECTIONS)[number];

export type RulesSection = RulesSectionEntry['id'];

export const FORMER_RULES_SECTIONS: Readonly<Record<string, RulesSection>> = {
  guidance: 'instructions',
  spending: 'initiative',
  trust: 'permissions',
  'security-findings': 'permissions',
  'replies-and-commits': 'review-replies',
};

type SectionParams = {
  readonly section: string | null | undefined;
};

export const rulesSectionEntryOf = ({ section }: SectionParams): RulesSectionEntry => {
  const id = section == null ? null : (FORMER_RULES_SECTIONS[section] ?? section);
  return RULES_SECTIONS.find((entry) => entry.id === id) ?? RULES_SECTIONS[0];
};
