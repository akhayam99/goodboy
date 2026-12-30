import { taskAnswers } from '../../../../../../features/tracker-create/testing/taskAnswers';

export type TaskSceneVariant =
  | 'one'
  | 'hosts'
  | 'many'
  | 'none'
  | 'slow'
  | 'lost'
  | 'known'
  | 'long'
  | 'read-only'
  | 'needs'
  | 'failed'
  | 'made'
  | 'made-nobody'
  | 'public';

type Params = {
  readonly variant: TaskSceneVariant;
};

type Answers = Readonly<Record<string, () => unknown>>;

const never = () => new Promise(() => undefined);

type RefuseParams = {
  readonly kind: string;
  readonly message: string;
};

const refuse = ({ kind, message }: RefuseParams) =>
  Promise.reject(Object.assign(new Error(message), { kind }));

const LONG_REPOSITORY = 'harborline/payments-ledger-and-refunds-of-every-region-outside';
const LONG_TEAM = 'Payments, ledger and refunds of every region outside the first launch';

const CHANGED: Readonly<Record<TaskSceneVariant, Answers>> = {
  one: {},
  hosts: {},
  many: {
    linear_issue_places: () => ({
      places: [
        { id: 'team-long', name: LONG_TEAM, isPublic: null },
        ...Array.from({ length: 249 }, (_, index) => ({
          id: `team-${index}`,
          name: `Region ${index + 1}`,
          isPublic: null,
        })),
      ],
      isCut: true,
    }),
  },
  none: {},
  slow: { summarize_session: never, linear_issue_places: never },
  lost: {
    linear_create_issue: () => refuse({ kind: 'unconfirmed', message: 'The answer was lost' }),
  },
  known: {
    issues_made_from: () => [
      { key: 'LED-12', url: 'https://linear.app/harborline/issue/LED-12' },
      {
        key: 'ledger-core#15',
        url: 'https://github.com/harborline/ledger-core/issues/15',
      },
    ],
  },
  long: {},
  'read-only': {
    linear_create_issue: () => refuse({ kind: 'read_only', message: 'The key can only read' }),
  },
  needs: {
    jira_issue_kind: () => ({
      typeId: '10001',
      typeName: 'Task',
      needs: ['Area', 'Release'],
      isPersonNeeded: true,
    }),
  },
  failed: {
    summarize_session: () => ({ stdout: '', stderr: '', exitCode: 1 }),
    linear_issue_places: () => refuse({ kind: 'http', message: 'No answer' }),
  },
  made: {},
  'made-nobody': {
    linear_create_issue: () => ({ ...taskAnswers.linear_create_issue(), isPersonLost: true }),
  },
  public: {
    github_issue_places: () => ({
      places: [
        { id: LONG_REPOSITORY, name: LONG_REPOSITORY, isPublic: true },
        ...taskAnswers.github_issue_places().places,
      ],
      isCut: true,
    }),
  },
};

export const taskSceneAnswers = ({ variant }: Params): Answers => ({
  ...taskAnswers,
  ...CHANGED[variant],
});
