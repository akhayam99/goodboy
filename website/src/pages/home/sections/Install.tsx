import './Install.css';
import { useEffect, useRef, useState } from 'react';
import { Chapter } from '../../../components/Chapter';
import { Statement } from '../../../components/Statement';
import { DownloadLink } from '../../../components/DownloadLink';
import { SendToComputer } from '../../../components/SendToComputer';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { SITE } from '../../../lib/site';
import { trackAttributes } from '../../../lib/trackAttributes';

const COPIED_MS = 1500;

export const Install = () => {
  const { platform, urls, versions, primary } = useDownloads();
  const [isCopied, setIsCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
    },
    [],
  );

  const handleCopy = () => {
    if (typeof navigator === 'undefined' || navigator.clipboard === undefined) {
      return;
    }
    navigator.clipboard
      .writeText(SITE.brew)
      .then(() => {
        setIsCopied(true);
        if (timeoutRef.current !== null) {
          clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => setIsCopied(false), COPIED_MS);
      })
      .catch(() => setIsCopied(false));
  };

  return (
    <Chapter id="install" tone="band" label="Install">
      <div className="install">
        <Statement
          headingId="install-title"
          eyebrow="Install"
          eyebrowKind="page"
          heading="Try it on your next task"
          lead={
            <>
              Free on macOS and Linux.
              <br />
              Sign in with the plans you already pay for.
            </>
          }
          isCentered
        />
        <div className="installActions onlyFine" data-reveal="">
          <div className="installButtons">
            <DownloadLink
              packageName={primary.packageName}
              location="install"
              urls={urls}
              versions={versions}
              className="btn installMain"
            >
              {primary.label}
            </DownloadLink>
            <StarButton location="install" variant="ghost" />
          </div>
          {platform === 'mac' ? (
            <p className="installBrew">
              <code>{SITE.brew}</code>
              <button
                type="button"
                onClick={handleCopy}
                aria-live="polite"
                {...trackAttributes({
                  event: 'copy_install_command',
                  params: { install_method: 'brew' },
                })}
              >
                {isCopied ? 'Copied' : 'Copy'}
              </button>
            </p>
          ) : null}
          <p className="installOther">
            {platform === 'linux' ? (
              <>
                <DownloadLink packageName="deb" location="install" urls={urls} versions={versions}>
                  .deb
                </DownloadLink>
                <DownloadLink packageName="rpm" location="install" urls={urls} versions={versions}>
                  .rpm
                </DownloadLink>
                <DownloadLink packageName="dmg" location="install" urls={urls} versions={versions}>
                  macOS
                </DownloadLink>
              </>
            ) : (
              <DownloadLink
                packageName="appimage"
                location="install"
                urls={urls}
                versions={versions}
              >
                Download for Linux
              </DownloadLink>
            )}
          </p>
        </div>
        <div className="installActions onlyCoarse" data-reveal="">
          <SendToComputer location="install" />
          <StarButton location="install" variant="touchGhost" />
          <p className="installOther">
            Goodboy runs on macOS and Linux. Save it now, install it later.
          </p>
        </div>
      </div>
    </Chapter>
  );
};
