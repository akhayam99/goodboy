type Params = { readonly tool: string };

const MAIL_LOOKS: ReadonlyArray<string> = ['look.mails', 'look.mail'];

export const isMailLook = ({ tool }: Params): boolean => MAIL_LOOKS.includes(tool);
