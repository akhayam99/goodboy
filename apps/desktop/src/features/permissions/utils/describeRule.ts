import { isFilePathTool } from '@goodboy/core/permissions';
import type { PermissionRulePattern } from '@goodboy/types';
import { askReader } from '../../../shared/platform/askReader';

type Params = {
  readonly pattern: PermissionRulePattern;
};

const stripWildcard = (matcher: string): string => matcher.replace(/(?::\*|\s\*|\*)$/, '').trim();

export const describeRule = ({ pattern }: Params): string => {
  const matcher = pattern.argsMatcher?.trim() ?? '';
  const tool = askReader().commandToolOf({ toolName: pattern.tool });
  if (tool !== null) {
    const prefix = stripWildcard(matcher);
    const isBash = tool.shell === 'bash';
    if (prefix === '') {
      return isBash ? 'Any command' : `Any ${tool.name} command`;
    }
    return `${isBash ? 'Commands' : `${tool.name} commands`} starting with "${prefix}"`;
  }
  if (isFilePathTool({ toolName: pattern.tool })) {
    return matcher === '' ? 'Edits to files' : `Edits to ${matcher}`;
  }
  return matcher === '' ? pattern.tool : `${pattern.tool}(${matcher})`;
};
