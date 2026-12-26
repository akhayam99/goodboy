export const TASK_TOOLS = ['linear', 'jira', 'gitlab'] as const;

export type TaskTool = (typeof TASK_TOOLS)[number];
