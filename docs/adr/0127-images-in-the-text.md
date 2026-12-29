# 127. How images get into the text

Status: accepted (29-12-2026)

## Context

An image comes from the media panel, a paste or a drop. A photo of a phone is large, and can say where it was taken. A post uses an image as Markdown in its body, and as a path in its front matter.

## Decision

- A JPG is drawn again in the browser, at most 2000 px on the long side, which also removes the data of the camera. Other types go up as they are.
- The user is never asked for a name. A pasted `image.png` gets the date and time.
- In the front matter the URL is inserted, and elsewhere `![alt](url)`, never inside another image.
- A paste or drop inserts when the upload is done, at the caret of then. It inserts nothing when another document was opened in between, or while a dialog is open: it then shows the URL.

## Consequences

Typing during an upload puts the image after what was typed. A drop goes to the caret, not to the mouse, because a textarea does not say where that is. In a form, a one-line field gets Markdown too, until there is a media property editor.
