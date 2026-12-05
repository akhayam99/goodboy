import './SharedContext.css';
import { Chapter } from '../../../components/Chapter';
import { ContextFlow } from '../../../mocks/ContextFlow';
import { Statement } from '../../../components/Statement';

export const SharedContext = () => (
  <Chapter id="context" tone="stage" label="Shared context">
    <div className="sharedContext">
      <Statement
        headingId="context-title"
        eyebrow="Shared context"
        eyebrowKind="group"
        heading="Stop re-explaining yourself"
        lead={
          <>
            When something matters, an agent writes it down for the whole session.
            <br />
            Every new agent starts briefed, with only what its role needs.
          </>
        }
        isCentered
        className="sharedContextHead"
      />
      <div className="sharedContextMock" data-reveal="">
        <ContextFlow />
      </div>
      <p className="sharedContextMore" data-reveal="">
        <a
          className="textLink"
          href="/features#context"
          data-see-more=""
          aria-label="See more about shared context"
        >
          See more
        </a>
      </p>
    </div>
  </Chapter>
);
