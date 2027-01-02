import type { PermissionRule, PermissionRulePattern } from '@goodboy/types';
import { queryProgramOf } from '../query-call/queryProgramOf';
import { holdsCommand } from './holdsCommand';

export type RunAct =
  | Readonly<{ kind: 'push'; branch: string; isForce: boolean }>
  | Readonly<{ kind: 'pullRequest' }>
  | Readonly<{ kind: 'merge' }>;

export const RULES_UNREAD = "Your permission rules couldn't be read";

type Params = {
  readonly rules: ReadonlyArray<PermissionRule>;
  readonly act: RunAct;
};

type ActParams = Pick<Params, 'act'>;

type PatternParams = {
  readonly pattern: PermissionRulePattern;
};

type RuleParams = {
  readonly rule: PermissionRule;
};

type VerbParams = {
  readonly verb: string;
};

const PLAIN_FLAGS: ReadonlyArray<string> = ['', ' -u', ' --set-upstream'];

const FORCE_FLAGS: ReadonlyArray<string> = [' --force', ' -f', ' --force-with-lease'];

const OWN_PROGRAMS: ReadonlyArray<string> = [true, false].flatMap((isWindows) =>
  Object.values(queryProgramOf({ isWindows })),
);

const PREFIX_MARK = /:\*+(?: \*)?$/;

const MARK_CHARS = ':* ';

const ownVerbsOf = ({ verb }: VerbParams): ReadonlyArray<string> =>
  OWN_PROGRAMS.map((program) => `${program} query ${verb}`);

const commandsOf = ({ act }: ActParams): ReadonlyArray<string> => {
  switch (act.kind) {
    case 'push': {
      const flags = act.isForce ? ['', ...FORCE_FLAGS] : PLAIN_FLAGS;
      const places = ['', ' origin', ` origin ${act.branch}`, ' origin HEAD'];
      return [
        ...flags.flatMap((flag) =>
          places.flatMap((place) => [`git push${flag}${place}`, `git push${place}${flag}`]),
        ),
        ...ownVerbsOf({ verb: act.isForce ? 'github push --force-with-lease' : 'github push' }),
      ];
    }
    case 'pullRequest':
      return [
        'gh pr create',
        'glab mr create',
        ...ownVerbsOf({ verb: 'github pr-create' }),
        ...ownVerbsOf({ verb: 'gitlab mr-create' }),
      ];
    case 'merge':
      return [
        'gh pr merge',
        'gh pr merge --auto',
        'glab mr merge',
        ...ownVerbsOf({ verb: 'github pr-merge' }),
        ...ownVerbsOf({ verb: 'gitlab mr-merge' }),
        ...ownVerbsOf({ verb: 'bitbucket pr-merge' }),
      ];
    default: {
      const exhaustive: never = act;
      return exhaustive;
    }
  }
};

const withSpacedMark = ({ pattern }: PatternParams): PermissionRulePattern => ({
  ...pattern,
  ...(pattern.argsMatcher !== undefined && {
    argsMatcher: pattern.argsMatcher.trim().replace(PREFIX_MARK, ' *'),
  }),
});

type TextParams = {
  readonly text: string;
};

const withoutLastStar = ({ text }: TextParams): string => {
  if (!text.endsWith('*')) {
    return text;
  }
  let end = text.length;
  while (end > 0 && MARK_CHARS.includes(text.charAt(end - 1))) {
    end -= 1;
  }
  return text.slice(0, end);
};

const ruleSentenceOf = ({ rule }: RuleParams): string => {
  const words = withoutLastStar({ text: (rule.pattern.argsMatcher ?? '').trim() });
  const what = words === '' ? 'every command' : `"${words}"`;
  return rule.decision === 'deny'
    ? `A permission rule forbids ${what}`
    : `A permission rule asks before ${what}`;
};

export const ruleAgainstOf = ({ rules, act }: Params): string | null => {
  const commands = commandsOf({ act });
  const rule = rules.find(({ decision, pattern }) => {
    if (decision === 'allow') {
      return false;
    }
    const spaced = withSpacedMark({ pattern });
    return (
      pattern.tool === '*' ||
      commands.some((command) =>
        holdsCommand({ pattern: spaced, toolName: 'Bash', input: { command } }),
      )
    );
  });
  return rule === undefined ? null : ruleSentenceOf({ rule });
};
