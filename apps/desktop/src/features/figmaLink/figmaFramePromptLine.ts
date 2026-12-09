type Params = {
  readonly url: string;
};

export const figmaFramePromptLine = ({ url }: Params): string =>
  `A Figma frame is linked to this session: ${url}. Read it with the figma MCP read tools (get_design_context, get_screenshot, get_metadata, get_variable_defs). Do not write to Figma.`;
