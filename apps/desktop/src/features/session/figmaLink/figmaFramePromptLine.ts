import { parseFigmaFrameUrl } from './parseFigmaFrameUrl';

type Params = {
  readonly url: string;
  readonly isReachable?: boolean;
  readonly isLead?: boolean;
};

type TargetParams = {
  readonly url: string;
};

const figmaLinkTargetOf = ({ url }: TargetParams): string => {
  const parsed = parseFigmaFrameUrl({ text: url });
  if (parsed.kind !== 'ok') {
    return url;
  }
  return `${url} (file ${parsed.frame.fileKey}, node ${parsed.frame.nodeId})`;
};

export const figmaFramePromptLine = ({
  url,
  isReachable = true,
  isLead = false,
}: Params): string => {
  const target = figmaLinkTargetOf({ url });
  if (isReachable) {
    const delegation = isLead
      ? ' Copy this link and node id into the task of every agent you hand design work to.'
      : '';
    return `A Figma frame is linked to this session: ${target}. Read it with the figma MCP read tools (get_design_context, get_screenshot, get_metadata, get_variable_defs). Don't write to Figma.${delegation}`;
  }
  const delegation = isLead
    ? " Still copy the link and node id into the task of an agent you hand design work to, and never say that agents can't open Figma."
    : '';
  return `A Figma frame is linked to this session: ${target}. The Figma read tools aren't available in this run. Tell the user in one line to check that Figma is connected on the Connections page and that this run's permission settings allow it, then go on without reading it.${delegation}`;
};
