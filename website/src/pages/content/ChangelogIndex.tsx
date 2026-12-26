import { SITE } from '../../lib/site';
import { ContentPage } from './ContentPage';
import type { Crumb } from '../../lib/Crumb';
import { formatDate } from './formatDate';
import { groupReleases } from './groupReleases';
import type { ReleaseSummary } from './ReleaseSummary';

type Props = {
  readonly crumbs: readonly Crumb[];
  readonly releases: readonly ReleaseSummary[];
};

export const ChangelogIndex = ({ crumbs, releases }: Props) => (
  <ContentPage
    time="night"
    crumbs={crumbs}
    title="Changelog"
    lead="See what each Goodboy release adds, improves and fixes, newest first."
    links={
      <>
        <a className="refLink" href={SITE.changelogFeed}>
          Feed
        </a>
        <a className="refLink" href={SITE.changelogSource}>
          Full history on GitHub
        </a>
      </>
    }
    isWide
  >
    <ol className="clList">
      {groupReleases({ releases }).map(({ main, patches }, index) => (
        <li key={main.version} className="clGroup">
          <time className="clDate" dateTime={main.date}>
            {formatDate(main.date)}
          </time>
          <div className="clBody">
            <h2 className="clTitle">
              <a href={SITE.release(main.version)}>Goodboy {main.version}</a>
            </h2>
            <p className="clText">{main.summary}</p>
            {patches.length === 0 ? null : (
              <details className="clPatches" open={index === 0}>
                <summary>
                  {patches.length === 1 ? '1 patch release' : `${patches.length} patch releases`}
                </summary>
                <ul>
                  {patches.map((patch) => (
                    <li key={patch.version}>
                      <a href={SITE.release(patch.version)}>{patch.version}</a>
                      <p>{patch.summary}</p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </li>
      ))}
    </ol>
  </ContentPage>
);
