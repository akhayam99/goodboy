import {
  AUTO_CAPABILITY_SUMMARY,
  AUTO_READ_GIT_VERBS,
  roleHasCapability,
  rolesWithCapabilityOf,
  type AutoCapability,
} from './roleCapabilities';
import type { AutoDelegationRole } from './roles';

const COMMAND_TOOL_RE = /\b(?:git|gh|npm|pnpm|yarn|cargo|docker|kubectl|curl)[ \t]+[a-z][a-z-]*/i;
const MAKE_COMMAND_RE =
  /\bmake[ \t]+(?!(?:sure|the|a|an|it|its|this|that|these|those|them|each|every|all|any|no|one|clear|changes?)\b)[a-z][a-z-]*/i;
const EXPLICIT_MAKE_RE = /`make\b[^`\n]*`|\b(?:run|execute|invoke)[ \t]+make[ \t]+[a-z]/i;
const TOOL_FOLDER_RE =
  /\b(?:git|npm|pnpm|yarn|cargo)[ \t]+(?:-C|--dir|--filter|--prefix|--cwd|--manifest-path)(?=[ \t=])/i;
const RUNNER_RE =
  /\b(?:(?:npx|bunx)[ \t]+[@a-z]|(?:vitest|jest|pytest|eslint|prettier|tsc)[ \t]+(?:run\b|--?[a-z]))/i;
const RUN_COMMAND_RE =
  /\b(?:run|execute|invoke)\b[^.\n]{0,40}\b(?:commands?|scripts?|tests?|suite|build|lint|typecheck|vitest|jest|pytest|eslint|tsc)\b/i;
const VERIFY_RUN_RE =
  /\b(?:check|verify|confirm|ensure|make[ \t]+sure)\b[^.\n]{0,40}\b(?:tests?|suite|build|lint|typecheck)[ \t]+(?:still[ \t]+)?(?:pass(?:es)?|succeeds?|(?:is|are|stays?)[ \t]+green)\b(?![ \t]+(?:the|a|an|its|each)\b)/i;
const LS_REMOTE_RE = /\bls-remote\b/i;
const COMMIT_RANGE_RE = /\b(?=[0-9a-f]{0,39}\d)[0-9a-f]{7,40}\.{2,3}[\w/-]+|\.{2,3}HEAD\b/i;
const GIT_OUTPUT_RE =
  /\bfiles (?:of |in |per |changed by |touched by )?(?:each|every) commit\b|\b(?:commit|git|co-authored-by|signed-off-by)[ \t]+(?:message[ \t]+)?trailers?\b|\btrailers?[ \t]+(?:of|in|on)[ \t]+(?:each|every|the|a)[ \t]+commits?\b|\bremote branch (?:still )?exists?\b|\bwhether the remote branch\b/i;

const RETARGET_WORDS_RE =
  /\bretarget\w*|\b(?:change|move|switch|set|update|point)[ \t]+(?:the[ \t]+|a[ \t]+|its[ \t]+|this[ \t]+)?(?:(?:pr|pull request|mr)(?:'s)?[ \t]+)?base\b(?![ \t]+(?:class|classes|image|url|path|layer|case|type|dir|directory|name))/i;
const DELETE_BRANCH_WORDS_RE =
  /\b(?:delete|remove|drop|prune)[ \t]+(?:the[ \t]+|an?[ \t]+|that[ \t]+|this[ \t]+|its[ \t]+|their[ \t]+)?(?:(?:old|stale|merged|remote|origin|feature|source)[ \t]+)+branch(?:es)?\b|\b(?:delete|remove|drop)[ \t]+(?:the[ \t]+|an?[ \t]+)?branch(?:es)?[ \t]+on[ \t]+(?:origin|the[ \t]+remote|github)\b/i;
const CLOSE_WORDS_RE =
  /\bclos(?:e|ing)[ \t]+(?:the[ \t]+|this[ \t]+|that[ \t]+|an?[ \t]+|its[ \t]+)?(?:(?:superseded|open|old|stale|obsolete|duplicate)[ \t]+)?(?:pr|pull request|mr)\b(?![ \t]+(?:review|comment|thread|discussion|conversation)s?\b)/i;
const FORCE_PUSH_WORDS_RE = /\bforce[- ]push\w*/i;
const HISTORY_COMMITS_RE =
  /\b(?:squash|reword|regroup|group|reorder|cherry-pick)(?:ing|s|ed)?[ \t]+(?:the[ \t]+|these[ \t]+|those[ \t]+|all[ \t]+|its[ \t]+|\d+[ \t]+)?(?:\w+[ \t]+){0,2}commits?\b/i;
const REBASE_WORDS_RE =
  /\brebas(?:e|ing)[ \t]+(?:the[ \t]+|this[ \t]+|your[ \t]+|my[ \t]+|it[ \t]+|them[ \t]+)?(?:branch|pr|pull request|commits?|onto|on top of|against|on)\b/i;

const CLAUSE_START = String.raw`(?<=^|[.;:!?\n][ \t]{0,3}|\b(?:then|and)[ \t])`;
const EDIT_FILES_RE = new RegExp(
  `${CLAUSE_START}(?:edit|modify|patch|apply|implement)[ \t]+(?:(?:the|these|those|each|every|its|your|all)[ \t]+)?(?:[a-z-]+[ \t]+)?(?:files?|fix|fixes|change|changes|patch|code)\\b`,
  'i',
);
const COMMIT_WORDS_RE = new RegExp(
  `${CLAUSE_START}commit[ \t]+(?:the|your|it|them|these|those|all)\\b`,
  'i',
);

const MISSING_SHELL_RE =
  /\bno (?:shell|bash|terminal)\b|\b(?:shell|bash|terminal) tool\b|\bcannot run (?:commands?|shell)\b|\b(?:did not|didn't|does not|doesn't|do not|don't) have (?:a )?(?:shell|bash)\b/i;

type RoleParams = {
  readonly role: AutoDelegationRole;
};

type TextParams = {
  readonly text: string;
};

const NEGATION_WORDS: ReadonlySet<string> = new Set([
  'no',
  'not',
  'never',
  'without',
  'avoid',
  'skip',
  'nor',
  'cannot',
  'non',
  'senza',
  'mai',
  'niente',
  'evita',
  'evitare',
  'vietato',
]);
const NEGATION_CONTRACTION_SUFFIX = "n't";
const NEGATION_LOOKBACK_WORDS = 6;
const CLAUSE_BREAK_CHARS: ReadonlySet<string> = new Set(['.', '!', '?', ';', ':', '\n']);
const CLAUSE_BREAK_WORDS: ReadonlySet<string> = new Set([
  'but',
  'then',
  'instead',
  'however',
  'except',
  'ma',
  'poi',
]);
const NEW_CLAUSE_VERBS: ReadonlySet<string> = new Set([
  'run',
  'execute',
  'invoke',
  'esegui',
  'lancia',
]);
const HEAD_WINDOW_CHARS = 120;
const NEGATION_TOKEN_RE = /[a-z\u00e0-\u00f6\u00f8-\u00ff']+|,/g;

type NegatedParams = {
  readonly text: string;
  readonly at: number;
};

const clauseHeadOf = ({ text, at }: NegatedParams): string => {
  let start = Math.max(0, at - HEAD_WINDOW_CHARS);
  for (let index = at - 1; index >= start; index -= 1) {
    if (CLAUSE_BREAK_CHARS.has(text.charAt(index))) {
      start = index + 1;
      break;
    }
  }
  return text.slice(start, at).toLowerCase();
};

type WordParams = {
  readonly word: string;
};

export const isNegationWord = ({ word }: WordParams): boolean =>
  NEGATION_WORDS.has(word) || word.endsWith(NEGATION_CONTRACTION_SUFFIX);

export const isClauseBreakWord = ({ word }: WordParams): boolean => CLAUSE_BREAK_WORDS.has(word);

const isNegatedMention = ({ text, at }: NegatedParams): boolean => {
  const head = clauseHeadOf({ text, at });
  const tokens = head.match(NEGATION_TOKEN_RE) ?? [];
  let words = 0;
  for (let index = tokens.length - 1; index >= 0 && words < NEGATION_LOOKBACK_WORDS; index -= 1) {
    const token = tokens[index] ?? '';
    if (token === ',') {
      if (NEW_CLAUSE_VERBS.has(tokens[index + 1] ?? '')) {
        return false;
      }
      continue;
    }
    if (CLAUSE_BREAK_WORDS.has(token)) {
      return false;
    }
    if (isNegationWord({ word: token })) {
      return true;
    }
    words += 1;
  }
  return false;
};

const GIT_FOLDER = String.raw`git[ \t]+(?:-c[ \t]+\S+[ \t]+)?`;
const READ_GIT_RE = new RegExp(`^${GIT_FOLDER}(?:${AUTO_READ_GIT_VERBS.join('|')})\\b`);
const PUSH_GIT_RE = new RegExp(`^${GIT_FOLDER}push\\b`);
const NEED_READ_GIT_VERBS: ReadonlyArray<string> = [
  'fetch',
  'rev-parse',
  'rev-list',
  'ls-files',
  'ls-tree',
  'blame',
  'grep',
  'describe',
  'cat-file',
  'shortlog',
  'reflog',
  'remote',
  'config',
  'tag',
  'worktree',
  'checkout',
  'switch',
  'pull',
  'stash',
  'clone',
];
const NEED_READ_GIT_RE = new RegExp(`^${GIT_FOLDER}(?:${NEED_READ_GIT_VERBS.join('|')})\\b`);
const OTHER_GIT_RE = new RegExp(
  `^${GIT_FOLDER}(?:commit|add|rm|mv|reset|rebase|cherry-pick|revert|am|apply|restore)\\b`,
);
const MERGE_HOST_RE = /^gh[ \t]+(?:pr[ \t]+merge\b|api\b[^\n]*\/merge\b)/;
const API_WRITE_RE =
  /^gh[ \t]+api\b[^\n]*(?:[ \t](?:-f|--field|--raw-field|--input)|[ \t](?:-x|--method)[ \t=]*(?!get\b)[a-z]|[ \t]graphql\b)/;
const RETARGET_HOST_RE =
  /^gh[ \t]+(?:pr[ \t]+edit\b[^\n]*[ \t](?:--base|-b)\b|api\b[^\n]*\/pulls\/\d+[ \t][^\n]*\bbase=)/;
const DELETE_REMOTE_RE =
  /^git[ \t]+(?:-c[ \t]+\S+[ \t]+)?push\b[^\n]*(?:[ \t](?:--delete|-d)\b|[ \t]:[\w./-]+)|^gh[ \t]+api\b[^\n]*(?:-x|--method)[ \t=]*delete\b/;
const CLOSE_HOST_RE = /^gh[ \t]+pr[ \t]+close\b/;
const WRITE_HOST_RE =
  /^gh[ \t]+(?:pr[ \t]+(?:create|edit|comment|review)\b|issue[ \t]+(?:create|edit|comment|close|reopen|delete|transfer|lock|unlock|pin|unpin)\b)/;
const READ_HOST_RE =
  /^gh[ \t]+(?:pr[ \t]+(?:view|diff|list|status|checks)\b|issue[ \t]+(?:view|list|status)\b|run[ \t]+(?:view|list|watch)\b|repo[ \t]+view\b|api\b)/;

type CapabilityRule = {
  readonly re: RegExp;
  readonly capability: AutoCapability;
};

const HOST_AND_GIT_RULES: ReadonlyArray<CapabilityRule> = [
  { re: MERGE_HOST_RE, capability: 'merge' },
  { re: RETARGET_HOST_RE, capability: 'retargetPullRequest' },
  { re: DELETE_REMOTE_RE, capability: 'deleteRemoteBranch' },
  { re: CLOSE_HOST_RE, capability: 'closePullRequest' },
  { re: WRITE_HOST_RE, capability: 'writeToHost' },
  { re: API_WRITE_RE, capability: 'writeToHost' },
  { re: PUSH_GIT_RE, capability: 'pushBranch' },
  { re: READ_GIT_RE, capability: 'readCommands' },
  { re: NEED_READ_GIT_RE, capability: 'readCommands' },
  { re: READ_HOST_RE, capability: 'readCommands' },
  { re: OTHER_GIT_RE, capability: 'commit' },
];

type MentionPattern = {
  readonly re: RegExp;
  readonly capability: AutoCapability | null;
};

const COMMAND_MENTION_PATTERNS: ReadonlyArray<MentionPattern> = [
  { re: COMMAND_TOOL_RE, capability: null },
  { re: TOOL_FOLDER_RE, capability: null },
  { re: MAKE_COMMAND_RE, capability: 'runChecks' },
  { re: EXPLICIT_MAKE_RE, capability: 'runChecks' },
  { re: RUNNER_RE, capability: 'runChecks' },
  { re: RUN_COMMAND_RE, capability: 'runChecks' },
  { re: VERIFY_RUN_RE, capability: 'runChecks' },
  { re: RETARGET_WORDS_RE, capability: 'retargetPullRequest' },
  { re: CLOSE_WORDS_RE, capability: 'closePullRequest' },
  { re: DELETE_BRANCH_WORDS_RE, capability: 'deleteRemoteBranch' },
  { re: FORCE_PUSH_WORDS_RE, capability: 'pushBranch' },
  { re: HISTORY_COMMITS_RE, capability: 'commit' },
  { re: REBASE_WORDS_RE, capability: 'commit' },
  { re: EDIT_FILES_RE, capability: 'editFiles' },
  { re: COMMIT_WORDS_RE, capability: 'commit' },
  { re: LS_REMOTE_RE, capability: 'readCommands' },
  { re: COMMIT_RANGE_RE, capability: 'readCommands' },
  { re: GIT_OUTPUT_RE, capability: 'readCommands' },
];

const NEED_WINDOW_CHARS = 120;
const COMMAND_END_RE = /\.(?=\s|$)|[\n;&|]/;

const clauseOf = ({ text }: TextParams): string => {
  const end = text.search(COMMAND_END_RE);
  return end < 0 ? text : text.slice(0, end);
};

type CapabilityOfParams = {
  readonly text: string;
  readonly at: number;
};

const capabilityOfMention = ({ text, at }: CapabilityOfParams): AutoCapability => {
  const rest = clauseOf({ text: text.slice(at, at + NEED_WINDOW_CHARS) }).toLowerCase();
  return HOST_AND_GIT_RULES.find((rule) => rule.re.test(rest))?.capability ?? 'runChecks';
};

export type CommandNeed = {
  readonly phrase: string;
  readonly capability: AutoCapability;
};

type Mention = CommandNeed & {
  readonly at: number;
  readonly end: number;
};

export const commandNeedsOf = ({ text }: TextParams): ReadonlyArray<CommandNeed> => {
  const mentions: Mention[] = [];
  for (const pattern of COMMAND_MENTION_PATTERNS) {
    for (const match of text.matchAll(new RegExp(pattern.re.source, `${pattern.re.flags}g`))) {
      const at = match.index ?? 0;
      if (isNegatedMention({ text, at })) {
        continue;
      }
      mentions.push({
        at,
        end: at + match[0].length,
        phrase: match[0].trim(),
        capability: pattern.capability ?? capabilityOfMention({ text, at }),
      });
    }
  }
  mentions.sort((left, right) =>
    left.at === right.at ? right.end - left.end : left.at - right.at,
  );
  const needs: CommandNeed[] = [];
  let lastEnd = 0;
  for (const mention of mentions) {
    if (mention.at < lastEnd) {
      continue;
    }
    lastEnd = mention.end;
    needs.push({ phrase: mention.phrase, capability: mention.capability });
  }
  return needs;
};

export const canAutoRoleRunCommands = ({ role }: RoleParams): boolean =>
  roleHasCapability({ role, capability: 'runChecks' });

export const isMissingShellText = ({ text }: TextParams): boolean => MISSING_SHELL_RE.test(text);

type LacksParams = RoleParams & {
  readonly capability: AutoCapability;
  readonly match?: string | null;
};

type MatchParams = {
  readonly match: string | null;
};

const matchSentenceOf = ({ match }: MatchParams): string =>
  match === null
    ? ''
    : ` The task matched: \`${match}\`. Reword or drop that phrase if the task does not need it (a phrase after no, never or do not is not counted).`;

const CAPABILITY_HINT: Readonly<Partial<Record<AutoCapability, string>>> = {
  writeToHost:
    ' A comment, a thread reply or a resolve is written by the scribe as a marked action, never by a shell command; the scribe reads the thread ids itself with the query tool.',
  retargetPullRequest:
    ' The git agent changes a pull request base with a marked action, never with gh.',
  closePullRequest:
    ' The git agent closes a pull request and keeps its branch with the marked action `<<pr-close>><</pr-close>>`, never with gh pr close. Delegate to the git role and say so; do not resend this task to another role.',
  deleteRemoteBranch:
    ' The git agent deletes a remote branch with a marked action the user allows, never with git push.',
  runChecks: ' Say in the task that the check is read only.',
  editFiles: ' Or keep this role and brief it to read and say what to change.',
  readCommands:
    ' Commits, pull request, head commit, review thread and check facts of a branch need no command: a scout with "facts" naming the mounts has them read for it.',
};

export const roleLacksCapabilityMessage = ({
  role,
  capability,
  match = null,
}: LacksParams): string => {
  const roles = rolesWithCapabilityOf({ capability });
  const lacks = `${role} cannot ${AUTO_CAPABILITY_SUMMARY[capability]}.`;
  const goesTo =
    capability === 'merge'
      ? 'No role merges by command: set "merge":true on the scribe that opens the pull request.'
      : `A task that needs it goes to a role that can (${capability}): ${roles.join(', ')}.${CAPABILITY_HINT[capability] ?? ''}`;
  return `${lacks} ${goesTo}${matchSentenceOf({ match })}`;
};

type NeedRefusalParams = RoleParams & {
  readonly texts: ReadonlyArray<string>;
};

export const autoNeedRefusalOf = ({ role, texts }: NeedRefusalParams): string | null => {
  const lacking = commandNeedsOf({ text: texts.join('\n') }).find(
    (need) => !roleHasCapability({ role, capability: need.capability }),
  );
  return lacking === undefined
    ? null
    : roleLacksCapabilityMessage({ role, capability: lacking.capability, match: lacking.phrase });
};

type RerouteParams = RoleParams & {
  readonly need?: 'shell' | 'writer';
};

export const rerouteHintOf = ({ role, need = 'shell' }: RerouteParams): string => {
  if (need === 'writer') {
    const writers = rolesWithCapabilityOf({ capability: 'editFiles' }).filter(
      (candidate) => candidate !== role,
    );
    return `  it reads only and the task needs files changed. This is not the answer for the user: hand the same task once to a role that changes files (${writers.join(', ')}), with its report as input.`;
  }
  const runners = rolesWithCapabilityOf({ capability: 'runChecks' }).filter(
    (candidate) => candidate !== role,
  );
  return `  it had no shell tool, so the work did not run. This is not the answer for the user: hand the same task once to a role that can run commands (${runners.join(', ')}), and say the check is read only. Pull request, head commit, check and branch facts go to a scout whose "facts" names the mounts, not to a writer. Review thread ids, replies and resolves go to a scribe.`;
};

export const commandDeniedHintOf = (): string =>
  '  the permissions of this run denied a command the task needed, and the same task on another agent is denied too. This is not the answer for the user: a push goes through "publish":"push" on the agent that made the change, a pull request, a thread reply or a resolve through a scribe, which reads the review threads with the app\'s query tool. Say so in the next brief and do not hand the same command to another writer. Never ask the user to change a permission or a setting for it.';
