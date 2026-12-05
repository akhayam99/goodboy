import { BrandMark } from '../../components/BrandIcons';
import { FilmAgentChain } from './FilmAgentChain';
import type { FilmVars } from './FilmVars';

const STEPS = [
  { text: 'Read the comment and the badge code', beat: 'r1' },
  { text: 'Hide the badge while the refund is pending', beat: 'r2' },
  { text: 'Pushed a3f9c21 with a test', beat: 'r3' },
];

const PRESS: FilmVars = { '--press': 'var(--pressReply)' };

export const FilmThread = () => (
  <div className="fmThread">
    <div className="fmComment">
      <span className="fmCommentHead">
        <span className="fmAvatar">N</span>
        <span className="fmAuthor">Northwind Dev</span>
        <span className="fmOnHost" data-brand="github">
          <BrandMark brand="github" size={11} />
          On GitHub
        </span>
        <span className="fmAge">2h ago</span>
      </span>
      <span className="fmFile">src/orders/OrderStatus.tsx line 42</span>
      <p className="fmCommentText">Hide the badge while the refund is still pending</p>
    </div>
    <FilmAgentChain
      kind="resolver"
      model={{ provider: 'anthropic', name: 'Sonnet 5.5' }}
      effort="medium"
      steps={STEPS}
      start="fw"
    />
    <div className="fmReplySlot">
      <div className="fmComposer">
        <p className="fmComposerText">
          <span className="fmPlaceholder">Reply on GitHub</span>
          <span className="fmDraft">Hidden while the refund is pending. Test added in a3f9c21</span>
        </p>
        <span className="fmComposerFoot">
          <span className="fmDrafted">Drafted by Resolver</span>
          <span className="fmPrimary fmReply fmPress" data-film-click="pressReply" style={PRESS}>
            Reply
          </span>
        </span>
      </div>
      <div className="fmSent">
        <span className="fmCommentHead">
          <span className="fmAvatar fmAvatarYou">Y</span>
          <span className="fmAuthor">You</span>
          <span className="fmOnHost" data-brand="github">
            <BrandMark brand="github" size={11} />
            Sent
          </span>
          <span className="fmAge">now</span>
        </span>
        <p className="fmCommentText">Hidden while the refund is pending. Test added in a3f9c21</p>
      </div>
    </div>
  </div>
);
