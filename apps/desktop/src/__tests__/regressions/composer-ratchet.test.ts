// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';

type Kind = 'message' | 'document';

const DESKTOP_SRC = join(__dirname, '..', '..');
const SKIP_SEGMENTS = new Set(['__tests__', 'node_modules', 'dist', 'mocks', 'MockScene']);
const RAW_FIELD = /<(?:Textarea|textarea)\b/;
const ANY_PROMPT_FIELD = /<(?:PromptField|AgentComposer)\b/g;
const TAG_OPEN = /<(PromptField|AgentComposer)\b/g;
const KIND_ATTRIBUTE = /\bkind="(message|document)"/;

const AGENT_COMPOSERS: Readonly<Record<string, ReadonlyArray<Kind>>> = {
  'features/chat/components/ChatInput/index.tsx': ['message'],
  'features/history/JobBanner/JobBannerNote.tsx': ['document'],
  'features/workspace-chat/components/ChatComposer/index.tsx': ['message'],
  'features/session/ask/components/AskDrawer/AskComposer.tsx': ['message'],
  'features/voice/components/AssistantPane/AssistantComposer.tsx': ['message'],
  'features/session/components/StartRun/StartRun.tsx': ['message'],
  'features/session/components/StartRun/TaskBox.tsx': ['message'],
  'features/session/components/StartForm/StartGuidanceChip.tsx': ['document'],
  'features/session/components/SessionKickoff/StartTaskField.tsx': ['message'],
  'features/context/components/QuestionsTab/CustomAnswerField/index.tsx': ['message'],
  'features/context/components/QuestionsTab/PlainQuestion/OwnAnswer.tsx': ['message'],
  'features/context/components/QuestionsTab/QuestionCard/QuestionAnswerInput.tsx': ['message'],
  'features/context/components/QuestionsTab/DelegateAnswerRow/index.tsx': ['document'],
  'features/chat/components/ChatView/AnswerDifferently.tsx': ['message'],
  'features/resolve/components/FixCommentsDrawer/OutcomeQuestion.tsx': ['document'],
  'features/resolve/components/CommentResult/ReplyDraftField.tsx': ['document'],
  'features/workflows/components/WorkflowStudio/WorkflowEditor/GoalField.tsx': ['document'],
  'features/workflows/components/WorkflowStudio/WorkflowEditor/GuideTextField.tsx': ['document'],
  'features/workflows/components/WorkflowRulesPanel/RulesGuidanceBand.tsx': ['document'],
  'features/workflows/components/StepTree/StepEditorFields.tsx': ['document', 'document'],
  'features/artifacts/components/ArtifactCreationPane/ArtifactBriefField.tsx': ['document'],
  'shared/components/ReportHintPopover/index.tsx': ['document'],
  'features/meetings/report/AskBox/index.tsx': ['document'],
  'shared/components/CommentComposer/index.tsx': ['document'],
  'features/wireframes/components/WireframeViewer/ChangeComposer.tsx': ['document'],
  'features/workspace-chat/components/TurnIntoWorkPanel/index.tsx': ['document'],
  'features/auto/adopt/MoveToAutoPanel.tsx': ['document'],
  'shared/components/StartHint.tsx': ['document'],
  'features/permissions/components/PermissionRequestCard/DenyReasonPanel.tsx': ['document'],
  'features/integrations/components/LaunchSessionPanel/index.tsx': ['document'],
  'features/work/sendToLead/PickToLeadField.tsx': ['message'],
};

const NOT_AGENT: Readonly<Record<string, string>> = {
  'shared/components/PromptField/index.tsx': 'the shared field itself',
  'shared/components/ProjectLinkList/ProjectDescriptionField.tsx':
    'a one-line project description, not a message to an agent',
  'shared/components/AgentComposer/index.tsx': 'the shared composer itself',
  'shared/components/Conversation/ConversationComposer.tsx':
    'issue and MR comments, read by people',
  'features/review/components/WriteReview/WriteReviewForm.tsx':
    'a review on GitHub, read by people',
  'features/branch/components/PullRequestTab/PullRequestDescription.tsx':
    'the pull request body, read by people',
  'features/branch/components/PullRequestTab/Conversation/ConversationBox.tsx':
    'a comment on the pull request, read by people',
  'features/integrations/components/CreateReviewForm/ReviewTextCard.tsx':
    'the pull request body, read by people',
  'features/chat/components/ChatView/SlackDraftCard.tsx': 'a Slack reply, read by people',
  'features/resolve/components/ReviewFlow/CommentRunOutcome.tsx':
    'the reply a comment run posts on the host, read by people',
  'features/history/components/CommitsHistory/RewordEditor.tsx': 'a commit message',
  'features/diff/components/CommitPanel/index.tsx': 'a commit message',
  'features/scripts/components/ScriptEditor/index.tsx': 'a shell script',
  'features/mail/components/MailReader/MailDock/MailDockDraft.tsx': 'a mail draft, read by people',
  'features/meetings/components/MeetingNoteForm.tsx': 'a note kept on a meeting, read by you',
  'features/capture/components/CaptureLineOpen/CaptureLineEdit.tsx':
    'a note, a todo or a reminder you jotted, read by you',
  'features/settings/components/SettingsStudio/ReplyStyleNoteField.tsx': 'a setting',
  'features/settings/components/SettingsStudio/ReplyTemplateField.tsx': 'a setting',
  'features/artifacts/components/ArtifactShell/ArtifactDocumentShell.tsx':
    'an artifact document edited in place',
  'features/artifacts/components/PlanEditor/index.tsx': 'a plan edited in place',
  'features/session/components/ContextDrawer/GoalTab.tsx': 'saved session context, edited in place',
  'features/session/components/SessionOverviewPane/GoalFromWorkCard.tsx':
    'a proposed title and saved session goal, edited before applying',
  'shared/components/BlockEditor.tsx': 'saved session context, edited in place',
  'features/workflows/components/WorkflowStudio/WorkflowEditor/BuilderTitleField.tsx': 'a title',
  'shared/components/DescriptionSection/index.tsx': 'a description edited in place',
  'shared/components/ProfileForm/index.tsx': 'a profile form',
};

const listSources = (dir: string, acc: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    if (SKIP_SEGMENTS.has(entry)) {
      continue;
    }
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      listSources(full, acc);
      continue;
    }
    if (entry.endsWith('.tsx') && !entry.endsWith('.test.tsx')) {
      acc.push(full);
    }
  }
  return acc;
};

const sources = listSources(DESKTOP_SRC).map((file) => ({
  path: relative(DESKTOP_SRC, file),
  text: readFileSync(file, 'utf8'),
}));

const textFields = sources.filter(
  ({ text }) => RAW_FIELD.test(text) || (text.match(ANY_PROMPT_FIELD) ?? []).length > 0,
);

const openingTagEndOf = (text: string, from: number): number => {
  let depth = 0;
  let quote = '';
  for (let index = from; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (quote !== '') {
      quote = char === quote ? '' : quote;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }
    if (char === '{') {
      depth += 1;
    }
    if (char === '}') {
      depth -= 1;
    }
    if (char === '>' && depth === 0 && text.charAt(index - 1) !== '=') {
      return index;
    }
  }
  return text.length;
};

const kindsOf = (text: string): ReadonlyArray<string> =>
  [...text.matchAll(TAG_OPEN)].map((match) => {
    const attributes = text.slice(match.index, openingTagEndOf(text, match.index));
    const kind = KIND_ATTRIBUTE.exec(attributes)?.[1] ?? '';
    return kind === '' && match[1] === 'AgentComposer' ? 'message' : kind;
  });

describe('every composer that talks to an agent is a PromptField of its kind', () => {
  it('classifies every file that renders a text area', () => {
    const unclassified = textFields
      .map(({ path }) => path)
      .filter((path) => AGENT_COMPOSERS[path] === undefined && NOT_AGENT[path] === undefined);
    expect(unclassified).toEqual([]);
  });

  it('keeps no stale row in either list', () => {
    const present = new Set(textFields.map(({ path }) => path));
    const stale = [...Object.keys(AGENT_COMPOSERS), ...Object.keys(NOT_AGENT)].filter(
      (path) => !present.has(path),
    );
    expect(stale).toEqual([]);
  });

  it.each(Object.entries(AGENT_COMPOSERS))('%s', (path, kinds) => {
    const source = sources.find((entry) => entry.path === path);
    expect(source).toBeDefined();
    const text = source?.text ?? '';
    expect(RAW_FIELD.test(text)).toBe(false);
    expect((text.match(ANY_PROMPT_FIELD) ?? []).length).toBe(kinds.length);
    expect(kindsOf(text)).toEqual(kinds);
  });

  it('keeps the people and settings fields off the prompt field', () => {
    const offenders = Object.keys(NOT_AGENT)
      .filter(
        (path) =>
          path !== 'shared/components/PromptField/index.tsx' &&
          path !== 'shared/components/AgentComposer/index.tsx',
      )
      .filter((path) =>
        /<(?:PromptField|AgentComposer)\b/.test(
          sources.find((entry) => entry.path === path)?.text ?? '',
        ),
      );
    expect(offenders).toEqual([]);
  });

  it('reads the kind of a PromptField and spots a raw text area', () => {
    expect(kindsOf('<PromptField value={text} kind="document" />')).toEqual(['document']);
    expect(kindsOf('<PromptField kind="message" /><PromptField kind="document" />')).toEqual([
      'message',
      'document',
    ]);
    expect(kindsOf('<PromptField value={text} />')).toEqual(['']);
    expect(kindsOf('<AgentComposer text={text} onSend={() => go()} />')).toEqual(['message']);
    expect(kindsOf('<AgentComposer kind="document" onSend={() => go()} />')).toEqual(['document']);
    expect(RAW_FIELD.test('<Textarea value={text} />')).toBe(true);
    expect(RAW_FIELD.test('<textarea />')).toBe(true);
    expect(RAW_FIELD.test('<TextareaAutosize />')).toBe(false);
  });
});
