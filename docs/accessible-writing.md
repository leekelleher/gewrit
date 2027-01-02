# Writing accessible documents

A document that is easy to read with a screen reader, a keyboard or a large font is easier to read for everyone. Gewrit helps with a part of it. The rest only you can do.

On macOS, use Cmd where this page says Ctrl.

## Check a document

Run "Check accessibility" from the command palette. It opens a panel beside the text, and finds three things:

- images without alt text
- headings that skip a level
- links without text, or with text such as "click here" or "read more"

Choose a problem to select it in the text. The list follows what you write, so you can repair one and go on to the next. Run the command again, or press Escape in the panel, to close it. On a narrow screen the panel covers the text, and closes when you choose a problem. The check reads the text field that has the focus: in a form, put the focus in the body first.

Other packages can add checks of their own.

The built-in link check knows English words only. The built-in checks skip front matter, fenced code and inline code, but read indented code and HTML comments as text. They do not know HTML elements, links by reference (`[text][name]`) or headings that are underlined with `=` or `-`, so a heading after an underlined one can be reported as skipped. "No problems were found" means that these checks found none, not that the document is accessible.

## Images

The alt text goes between the brackets:

```markdown
![A brown cow asleep under an oak](cow.jpg)
```

Say what the image adds to the text, not that it is an image. An image that is only decoration has empty brackets. The check reports it too, as only you know that it is decoration.

## Headings

Ctrl+K H makes the line a heading of level 2, then 3, then 4, then plain text again. The title of the page is level 1, so start at level 2 and do not skip a level.

Use a heading for a heading: a line in bold looks like one, and a screen reader does not find it.

## Links

Write where the link goes, in words that make sense on their own, as screen readers can list the links of a page without the text around them:

```markdown
Read the [installation guide](https://example.com/install).
```

## What only you can check

- Is the alt text right, and does it say what matters?
- Is the language plain? Are sentences short, and are abbreviations spelled out?
- Is every line that looks like a heading marked as one?
- Does the text make sense without colour, position or shape ("the green box on the right")?
- Do lists use list markers, and do tables have a header row?
