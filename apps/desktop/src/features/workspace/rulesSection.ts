import { NAMES } from '../../shared/utils/names';

export const RULES_GROUPS = [
  {
    label: 'What agents know',
    sections: [
      {
        id: 'about-you',
        label: 'About you',
        question: 'Who agents think they work for, and how they answer you.',
      },
      {
        id: 'guidance',
        label: NAMES.guidance,
        question: 'The standing instructions every agent that writes code gets.',
      },
    ],
  },
  {
    label: 'What agents may do',
    sections: [
      {
        id: 'initiative',
        label: 'Initiative',
        question:
          'How far a new run goes before it asks you, and whether it may open or merge a pull request.',
      },
      {
        id: 'permissions',
        label: NAMES.permissions,
        question: 'Which tools an agent may use, ask about or never touch.',
      },
      {
        id: 'spending',
        label: NAMES.spend,
        question: 'How much a new run may spend before it stops or warns you.',
      },
      {
        id: 'trust',
        label: 'Trust',
        question:
          'Which repositories may load their own agent config, and which secrets slipped into saved scripts.',
      },
    ],
  },
  {
    label: 'What their work follows',
    sections: [
      {
        id: 'branches',
        label: NAMES.branches,
        question: 'How a session branch is named, and what stays after its pull request merges.',
      },
      {
        id: 'replies-and-commits',
        label: NAMES.repliesAndCommits,
        question: 'How an agent answers a review and how its fixes land as commits.',
      },
    ],
  },
] as const;

type RulesSectionEntry = (typeof RULES_GROUPS)[number]['sections'][number];

export type RulesSection = RulesSectionEntry['id'];

const RULES_SECTIONS: ReadonlyArray<RulesSectionEntry> = RULES_GROUPS.flatMap(
  (group): ReadonlyArray<RulesSectionEntry> => group.sections,
);

type SectionParams = {
  readonly section: string | null | undefined;
};

export const rulesSectionEntryOf = ({ section }: SectionParams): RulesSectionEntry =>
  RULES_SECTIONS.find((entry) => entry.id === section) ?? RULES_SECTIONS[0]!;
