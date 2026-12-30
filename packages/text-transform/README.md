# Text transform

Commands that change text. The command palette lists them under "Transform".

- Convert to UPPER CASE (`Ctrl+Shift+U`) and to lower case (`Ctrl+U`) change the selected text. With only a caret, they do nothing. On macOS the key is Cmd. The shortcuts work while a text field has the focus.
- Encode to Base64, decode from Base64, sort lines and shuffle lines change the selected text, or all of the text when only a caret is set.

The default app does not load this package. To turn it on, add this line to `packages` in `gewrit.config.json`:

```json
"packages/text-transform.js"
```
