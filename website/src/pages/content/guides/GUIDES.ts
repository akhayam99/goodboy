import type { Guide } from '../Guide';
import { AGENT_COSTS_GUIDE } from './agentCostsGuide';
import { AGENTS_MD_GUIDE } from './agentsMdGuide';
import { AGENTS_TOGETHER_GUIDE } from './agentsTogetherGuide';
import { AGENTIC_IDE_GUIDE } from './agenticIdeGuide';
import { CLAUDE_SESSIONS_GUIDE } from './claudeSessionsGuide';
import { CONTEXT_HANDOFF_GUIDE } from './contextHandoffGuide';
import { FORGET_GUIDE } from './forgetGuide';
import { GLOSSARY_GUIDE } from './glossaryGuide';
import { MULTI_AGENT_WORKFLOW_GUIDE } from './multiAgentWorkflowGuide';
import { MANAGE_SESSIONS_GUIDE } from './manageSessionsGuide';
import { MULTI_REPO_GUIDE } from './multiRepoGuide';
import { ORCHESTRATOR_GUIDE } from './orchestratorGuide';
import { PARALLEL_AGENTS_GUIDE } from './parallelAgentsGuide';
import { REVIEW_AGENT_PR_GUIDE } from './reviewAgentPrGuide';
import { REVIEW_COMMENTS_GUIDE } from './reviewCommentsGuide';
import { RUN_LOCALLY_GUIDE } from './runLocallyGuide';
import { GUI_GUIDE } from './guiGuide';
import { CLAUDE_GUI_GUIDE } from './claudeGuiGuide';
import { CODEX_GUI_GUIDE } from './codexGuiGuide';
import { LINUX_GUIDE } from './linuxGuide';
import { OPEN_SOURCE_GUIDE } from './openSourceGuide';
import { KANBAN_GUIDE } from './kanbanGuide';
import { CONTEXT_GUIDE } from './contextGuide';
import { LIMITS_GUIDE } from './limitsGuide';
import { CLAUDE_LIMIT_GUIDE } from './claudeLimitGuide';
import { COMPARE_TOOLS_GUIDE } from './compareToolsGuide';
import { CONDUCTOR_GUIDE } from './conductorGuide';
import { WORKTREES_GUIDE } from './worktreesGuide';

export const GUIDES: readonly Guide[] = [
  WORKTREES_GUIDE,
  PARALLEL_AGENTS_GUIDE,
  CLAUDE_SESSIONS_GUIDE,
  REVIEW_COMMENTS_GUIDE,
  CONTEXT_HANDOFF_GUIDE,
  AGENT_COSTS_GUIDE,
  AGENTS_TOGETHER_GUIDE,
  MULTI_REPO_GUIDE,
  AGENTS_MD_GUIDE,
  FORGET_GUIDE,
  MULTI_AGENT_WORKFLOW_GUIDE,
  REVIEW_AGENT_PR_GUIDE,
  MANAGE_SESSIONS_GUIDE,
  AGENTIC_IDE_GUIDE,
  RUN_LOCALLY_GUIDE,
  ORCHESTRATOR_GUIDE,
  GUI_GUIDE,
  CLAUDE_GUI_GUIDE,
  CODEX_GUI_GUIDE,
  LINUX_GUIDE,
  OPEN_SOURCE_GUIDE,
  KANBAN_GUIDE,
  CONTEXT_GUIDE,
  LIMITS_GUIDE,
  CLAUDE_LIMIT_GUIDE,
  COMPARE_TOOLS_GUIDE,
  CONDUCTOR_GUIDE,
  GLOSSARY_GUIDE,
];
