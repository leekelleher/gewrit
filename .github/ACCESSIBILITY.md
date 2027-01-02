# Accessibility

> AI-assisted draft — pending legal/compliance review.

Last updated: 01-01-2027.

This page says where Gewrit stands. It is not a conformance claim.

## Target

[ATAG 2.0](https://www.w3.org/TR/ATAG20/) level AA, with [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA for the interface. ATAG has two parts: an interface that is accessible (part A), and help to write accessible content (part B). **Gewrit does not claim to meet the target yet:** the gaps and what was not tested are below.

It covers the app and its built-in packages. It does not cover other extension packages.

## What is in place

- **Keyboard.** The command palette lists every command that you can run. The main commands have shortcuts, and "Ctrl+K Ctrl+S" lists them. Tab moves the focus, also in the editor.
- **Dialogs** have a name, and Escape closes them.
- **Colours.** The text, border and accent colours of the app are checked for contrast, in the light and the dark scheme.
- **System settings.** The app follows the light or dark scheme of your system, and "Toggle dark mode" overrides it. In Windows high contrast mode, the active row of the palette stands out.
- **Help to write accessible content.** "Check accessibility" finds images without alt text, headings that skip a level and vague link text, says how to repair them and selects them, in a panel beside the text. "Heading" ("Ctrl+K H") makes real headings, `media` asks for alt text after an image insert, and there is a [writing guide](../docs/accessible-writing.md).
- **Your text is kept** as a draft while you write. Edits in the editor can be undone, and "Delete document" and "Discard changes" ask first.

## Known gaps

- Other packages can add accessibility checks, which Gewrit does not vouch for.
- The accessibility check has three built-in checks, and knows English link words only. It does not know HTML elements, links by reference or underlined headings, and reads indented code and HTML comments as text. In a multi-line field of a form, it does not scroll to the problem that you choose.
- It checks one text field: in a form, the one that has the focus.
- The message about alt text goes after a few seconds.
- The editor is one text field: the page has no heading, and you search in the text with the search of your browser.

## What was tested

- **Automated:** [axe](https://github.com/dequelabs/axe-core) on the editor, the command palette, a form, several dialogs and the panel of the accessibility check, and tests of keyboard use, colour contrast and forced colours, in Chromium. An automated check finds only a part of the problems.
- **Not tested:** screen readers (such as NVDA, Narrator or VoiceOver), 200% and 400% zoom, Windows high contrast mode outside the emulation of the browser, Firefox and Safari, and the shortcuts on keyboard layouts other than US.

## Supported browsers and assistive technology

Gewrit is tested automatically in Chromium only. It is meant to work in current Firefox, Safari and Edge too, but that is not tested here. No screen reader or other assistive technology has been tested yet, so none is listed as supported.

## If you change the interface

- Do everything that you changed with the keyboard only. Focus stays visible, and Tab can always move on.
- Give each control and dialog a name.
- Use the colour tokens (`--gw-*`), and check the light and the dark scheme.
- Add a new view or dialog to the axe checks in `apps/editor/tests/e2e/accessibility.spec.ts`.
- Update this page if what works, or what is missing, changes.

## Who maintains this

Lee Kelleher, the maintainer of Gewrit, keeps this page up to date.

## Report a problem

[Report an accessibility barrier](https://github.com/leekelleher/gewrit/issues/new?template=accessibility.yml). Say what you did, what happened, and which browser and assistive technology you use. Gewrit is a spare-time project, so a reply can take some days.
