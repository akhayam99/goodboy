import { NAMES } from '../../../shared/utils/names';

export type PlanPage =
  | 'projects'
  | 'profile'
  | 'instructions'
  | 'general'
  | 'permissions'
  | 'branches'
  | 'review-replies';

type PlanPageEntry = {
  readonly id: PlanPage;
  readonly label: string;
};

const ALL_PLAN_PAGES = [
  { id: 'projects', label: NAMES.projects },
  { id: 'profile', label: 'About you' },
  { id: 'instructions', label: 'Instructions' },
  { id: 'general', label: NAMES.everyRun },
  { id: 'permissions', label: NAMES.permissions },
  { id: 'branches', label: NAMES.branches },
  { id: 'review-replies', label: NAMES.repliesAndCommits },
] as const satisfies ReadonlyArray<PlanPageEntry>;

export const PLAN_PAGES: ReadonlyArray<PlanPage> = ALL_PLAN_PAGES.map((entry) => entry.id);

type LabelParams = {
  readonly page: PlanPage;
};

export const planPageLabel = ({ page }: LabelParams): string =>
  ALL_PLAN_PAGES.find((entry) => entry.id === page)?.label ?? page;
