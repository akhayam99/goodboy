# Support Goodboy

Run Goodboy on the work you already have. When something feels off, or you have an idea, report it from inside the app in one line.

### Report a bug

Tell us what broke in one line. Open **Help** with the **?** in a page head and choose **Report a bug**, or find it in the command palette. **What gets sent** shows exactly what leaves, with secrets, paths and emails stripped. A fact Goodboy can't read, such as the version or the system, shows no chip and is left out. After a crash, the next launch offers to report it. If GitHub doesn't take the report, the same text opens as a new issue in your browser.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/support-report-bug-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/support-report-bug-light.webp" alt="The Help panel open beside the Board and the Report a bug sheet over the page, with the type Bug, an empty line reading What went wrong, in one line, the chips with the version, the system, Board and the CLI, the What gets sent row, the note that it opens GitHub where you submit it, Add detail and Open on GitHub">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

## Under the hood

- Report a bug: the **?** in a page head (`apps/desktop/src/features/help/PageGuideButton/index.tsx`) opens the Help panel, and the Report a bug button of `apps/desktop/src/features/help/HelpPanel/HelpFoot.tsx` opens the report sheet.
