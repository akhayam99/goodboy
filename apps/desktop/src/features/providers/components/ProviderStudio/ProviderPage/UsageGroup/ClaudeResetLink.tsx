import { BAND_ROW_CLASS, Button, cn, ICON_SIZE } from '@goodboy/ui';
import { SquareArrowOutUpRight } from '@goodboy/ui/icons';
import { openLink } from '../../../../../open/openLink';

const CLAUDE_USAGE_URL = 'https://claude.ai/settings/usage';

export const ClaudeResetLink = () => (
  <div className={cn(BAND_ROW_CLASS, 'gap-default text-meta')}>
    <p className="min-w-0 flex-1 text-muted-foreground">Free resets work on claude.ai only.</p>
    <Button
      variant="ghost"
      size="sm"
      onClick={() => openLink({ url: CLAUDE_USAGE_URL, sessionId: null, place: 'outside' })}
    >
      Open Claude usage
      <SquareArrowOutUpRight size={ICON_SIZE.row} aria-hidden />
    </Button>
  </div>
);
