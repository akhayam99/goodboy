type Params = { readonly text: string };

const CODE = /```[\s\S]*?```|`[^`\n]+`/g;

export const withoutCode = ({ text }: Params): string => text.replace(CODE, ' ');
