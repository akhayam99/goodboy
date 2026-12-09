export type FigmaFrame = {
  readonly url: string;
  readonly fileKey: string;
  readonly nodeId: string;
};

export type FigmaFrameRefusal = 'not_a_url' | 'not_figma' | 'no_file_key' | 'no_node_id';

export type FigmaFrameResult =
  | { readonly kind: 'ok'; readonly frame: FigmaFrame }
  | { readonly kind: 'refused'; readonly reason: FigmaFrameRefusal };

type Params = {
  readonly text: string;
};

const FILE_PATH = /^\/(?:design|file|proto|board|make)\/([A-Za-z0-9]+)(?:\/|$)/;
const BRANCH_PATH = /^\/design\/[A-Za-z0-9]+\/branch\/([A-Za-z0-9]+)(?:\/|$)/;
const NODE_ID = /^\d+[-:]\d+(?:[-:]\d+)*$/;
const HOSTS = ['figma.com', 'www.figma.com'];

export const parseFigmaFrameUrl = ({ text }: Params): FigmaFrameResult => {
  let parsed: URL;
  try {
    parsed = new URL(text.trim());
  } catch {
    return { kind: 'refused', reason: 'not_a_url' };
  }
  if (parsed.protocol !== 'https:' || !HOSTS.includes(parsed.hostname)) {
    return { kind: 'refused', reason: 'not_figma' };
  }
  const match = FILE_PATH.exec(parsed.pathname);
  if (match === null) {
    return { kind: 'refused', reason: 'no_file_key' };
  }
  const nodeId = parsed.searchParams.get('node-id');
  if (nodeId === null || !NODE_ID.test(nodeId)) {
    return { kind: 'refused', reason: 'no_node_id' };
  }
  const fileKey = BRANCH_PATH.exec(parsed.pathname)?.[1] ?? match[1] ?? '';
  const canonical = new URL(`https://www.figma.com${parsed.pathname}`);
  canonical.searchParams.set('node-id', nodeId);
  return { kind: 'ok', frame: { url: canonical.toString(), fileKey, nodeId } };
};
