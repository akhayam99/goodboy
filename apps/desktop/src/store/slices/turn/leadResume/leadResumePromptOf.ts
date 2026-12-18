export type LeadResumePromptOfParams = Readonly<{
  prompt: string;
  content: string;
  resumeContent: string;
}>;

export const leadResumePromptOf = ({
  prompt,
  content,
  resumeContent,
}: LeadResumePromptOfParams): string =>
  prompt.startsWith(content) ? `${resumeContent}${prompt.slice(content.length)}` : prompt;
