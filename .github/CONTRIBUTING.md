# Contributing

Gewrit is a spare-time project, so replies can be slow.

- **Issues are welcome:** bugs, questions and ideas.
- **Open an issue before a pull request.** It saves you work on something that does not fit. The [roadmap](../docs/roadmap.md) shows where Gewrit is going.
- **An extension does not need to be in this repository.** You can host it yourself and list its URL in `gewrit.config.json`. See [Writing an extension package](../docs/extending.md).
- **Be kind.** The [code of conduct](CODE_OF_CONDUCT.md) applies here.
- **Security problems** do not go in an issue. See [SECURITY.md](SECURITY.md).

The [README](../README.md#development) says how to run the project. A pull request needs `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:coverage` and `npm run test:e2e` to pass. The tests need Chromium (`npx playwright install chromium`, once), and the end-to-end tests also need PHP 8.6 on the path.

Gewrit is developed with the help of Claude Code, and reviewed by Lee.
