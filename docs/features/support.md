# Support Goodboy

The best support is running Goodboy on the work you already have. When something feels off, or you have an idea, report it from inside the app in one line.

### Report a bug

Tell us what broke in one line. Open **Help** at the foot of the places rail and choose **Report a bug**, or press **⌘I** from any screen. **What gets sent** shows exactly what leaves, with secrets, paths and emails stripped. A fact Goodboy can't read, such as the version or the system, shows no chip and is left out. After a crash, the next launch offers to report it. If GitHub doesn't take the report, the same text opens as a new issue in your browser.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/support-report-bug-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/support-report-bug-light.webp" width="654" alt="The Report a bug sheet with the type Bug, an empty line reading What went wrong, in one line, the chips with the version, the system, Board and the CLI, the What gets sent row, the note that it opens GitHub in your browser, Add detail and Open on GitHub">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

## Under the hood

- Report a bug: `apps/desktop/src/app/components/ShellLeft/index.tsx` renders `HelpMenu` in the rail foot, as a rail item with the word Help; its Report a bug entry in `apps/desktop/src/app/components/ShellLeft/HelpMenu.tsx` opens the report sheet.
