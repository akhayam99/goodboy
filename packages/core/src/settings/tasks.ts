import type { AuxTaskId } from '@goodboy/types';
import { ASSISTANT_NAME } from '../voice/ASSISTANT_NAME';

export const TASKS: ReadonlyArray<{
  readonly id: AuxTaskId;
  readonly label: string;
  readonly description: string;
}> = [
  {
    id: 'summarizer',
    label: 'Step summaries',
    description: 'Sums up each finished step for the next one.',
  },
  {
    id: 'plan_generation',
    label: 'Plan drafting',
    description: 'Writes workflow steps from your goal.',
  },
  {
    id: 'prose_polish',
    label: 'Prose polish',
    description: 'Tidies goals and step instructions.',
  },
  {
    id: 'agent_naming',
    label: 'Agent naming',
    description: 'Names agents and the session from your first message.',
  },
  {
    id: 'issue_brief',
    label: 'Issue briefs',
    description: 'Turns a linked issue into a title and goal.',
  },
  {
    id: 'learnings',
    label: 'Learnings',
    description: 'Writes short explanations when work touches a topic you follow.',
  },
  {
    id: 'workflow_orchestrator',
    label: 'Older plan runs',
    description: 'Picks the next step in an older plan run.',
  },
  {
    id: 'question_delegate',
    label: 'Delegated answers',
    description: 'Answers a question you hand to an agent.',
  },
  {
    id: 'pr_draft',
    label: 'Scribe',
    description: 'Writes the title and body of a pull or merge request.',
  },
  {
    id: 'rebase',
    label: 'History rewriter',
    description: 'Merges the conflicts of a history clean-up in a copy.',
  },
  {
    id: 'recheck',
    label: 'Re-checks',
    description: 'Checks a fixed comment again against the new commits.',
  },
  {
    id: 'voice_coordinator',
    label: ASSISTANT_NAME,
    description: 'Answers what you say or type to it and runs it in the app.',
  },
];
