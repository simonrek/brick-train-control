# Contributing

Run the [checks](README.md#how-it-is-built) before every commit.

## Commit messages

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```text
type: short description

What changed and why, if the description is not enough.

- One change per line
```

- **Types:** `feat` (new function), `fix` (error), `docs`, `test`, `ci`, `refactor`, `chore`.
- **Description:** imperative and specific, lowercase, no full stop, about 50 and at most 72 characters.
- **Body:** optional, lines of at most 72 characters. State the change, the reason and the effect.
- **One topic per commit.**
- **Technical facts only.** No stories, chat contents, review reports, personal data or notes about how the work was done.

Example:

```text
fix: ignore a locked status.json on Windows

Windows does not delete a file while the page reads it. Continue the
restart instead of exiting.
```

The same rules apply to pull requests and release notes.
