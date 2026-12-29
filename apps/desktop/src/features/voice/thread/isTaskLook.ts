type Params = { readonly tool: string };

const TASK_LOOKS: ReadonlyArray<string> = ['look.tasks', 'look.task'];

export const isTaskLook = ({ tool }: Params): boolean => TASK_LOOKS.includes(tool);
