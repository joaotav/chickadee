# Contributing

Every change except small fixes starts as an issue. Changes are made on a branch and reach `main` through a pull request that is merged once CI passes.

- [Issues](#issues)
- [Branches and commits](#branches-and-commits)
- [Pull requests](#pull-requests)
- [Tests](#tests)
- [Changelog](#changelog)

## Issues

Open an issue before starting work, using one of the forms: bug report, feature request or tracking issue. Search the existing issues first. Report security problems privately instead, as [SECURITY.md](SECURITY.md) explains.

Larger efforts get a tracking issue, with the smaller issues attached as sub-issues in the order they should be done. The [MVP tracking issue](https://github.com/joaotav/chickadee/issues/1) lists the milestones in [docs/mvp-plan.md](docs/mvp-plan.md).

Small fixes, like a typo, a broken link or a CI tweak, can skip the issue and go straight to a pull request whose description says why.

### Labels

Each issue gets one type and usually one area. The other labels are added when they apply.

| Group | Labels | Use |
|---|---|---|
| Type | `bug`, `enhancement`, `documentation`, `chore`, `tracking` | What kind of work it is. The issue forms add `bug`, `enhancement` or `tracking`. `chore` is tooling, CI and maintenance. |
| Area | `area: new tab`, `area: popup`, `area: search`, `area: design`, `area: release` | The part of the extension it touches. `design` is how things look, `release` is packaging, signing and store listings. |
| Concern | `usability`, `accessibility`, `performance` | Something is hard to find, understand or use, a barrier for people with disabilities, or slow or heavy on memory. Can apply to any area. |
| Status | `needs triage`, `needs decision`, `needs confirmation`, `known issue` | `needs triage`: new and not reviewed yet. The bug report and feature request forms add it; remove it once the issue has its labels and, if planned, a milestone. `needs decision`: the issue has open choices, listed under "To decide", to agree on before work starts. Remove it once they're settled. `needs confirmation`: reported, but not reproduced yet; it gets `bug` once it is. `known issue`: a known limitation, documented, and not fixed for now. |

Dependabot adds `dependencies` and `javascript` to its own pull requests. GitHub's default labels, like `duplicate` and `wontfix`, keep their usual meaning.

## Branches and commits

Branch off `main`. Branch names start with your GitHub username, then the number of the issue the branch works on, then a short description: `joaotav/7-display-settings`. Branches for small fixes without an issue leave out the number: `joaotav/fix-readme-typo`.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), like `feat: add display settings` or `fix: keep collapse state after undo`. Each commit does one logical thing. Commits are signed, so GitHub shows them as Verified.

## Pull requests

Each pull request:

- does one thing, which should be clear from its title, description and issue
- links its issue with `Closes #N`, so merging closes the issue, or with `Part of #N` when the issue takes more than one pull request
- has a title in Conventional Commits form, because the title becomes the subject of its merge commit on `main`, with the PR number added: `feat: add display settings (#21)`
- includes tests and updates docs
- adds a [changelog](#changelog) entry when users will notice the change
- fills in the checklist from the template

Pull requests are merged into `main` with a merge commit once CI passes, so the branch's commits stay as they are, signed and in order. Before merging, fix-ups like "fix a typo in the last commit" are folded into the commit they fix. The branch is deleted after merging. `git log --first-parent main` shows one line per pull request.

Dependabot's pull requests are the exception: they have no issue and no changelog entry.

## Tests

| Command | What it runs |
|---|---|
| `npm test` | Unit and component tests (Vitest) |
| `npm run coverage` | The same, with how much of `src/` they run: a summary in the terminal and a report in `coverage/index.html` |
| `npm run test:e2e` | Builds the Chrome extension and runs the end-to-end tests (Playwright) |
| `npm run test:firefox` | Builds the Firefox extension and runs a smaller set of end-to-end tests in Firefox (Selenium) |
| `npm run check` | Type check, formatting (Prettier), lint (ESLint), unit and component tests with coverage, `npm audit` (failing on high advisories, except those listed in `scripts/audit.mjs`), Firefox build and `web-ext lint` |

Code is formatted with Prettier and linted with ESLint, and `npm run check` fails on code that isn't formatted or has lint errors. `npm run format` formats everything and `npm run lint` lists the lint errors; most editors can run both on save. Commits that only reformat go in `.git-blame-ignore-revs`, which GitHub's blame skips; for `git blame` to skip them too, run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once.

CI runs `npm run check`, `npm run test:e2e` and `npm run test:firefox` on every pull request. [docs/mvp-plan.md](docs/mvp-plan.md#testing) explains the test layers.

`npm run test:firefox` needs Firefox and [geckodriver](https://github.com/mozilla/geckodriver/releases) on your `PATH`. Ubuntu's Firefox comes with geckodriver. The tests run without a window; `FIREFOX_HEADED=1 npm run test:firefox` shows the browser, and a failed test leaves a screenshot in `test-results/firefox/`. They cover the main flows and what Firefox does its own way, and the top of `tests/firefox/firefox.ts` lists what they leave out. The browser's own parts, like the toolbar button and its permission prompt, still need a check by hand with `npm run dev:firefox`.

In CI the Firefox tests run on the Firefox and geckodriver that GitHub's runners come with, which GitHub updates, while the Chromium tests use the browser version fixed by Playwright. If the Firefox check fails on a change that didn't touch the extension, suspect a new Firefox first: the job prints both versions before the tests. The tests depend on geckodriver's `--allow-system-access` flag and on the `extensions.webextOptionalPermissionPrompts` preference, set in `tests/firefox/firefox.ts`.

For checking by hand, development builds add two buttons to the settings panel. **Add a few bookmarks** adds a small set of spaces, categories and bookmarks that covers the awkward cases, like long names, empty categories and a category with more than 10 bookmarks. **Add many bookmarks** adds about 900 bookmarks in 16 spaces, for trying the page when the tabs don't fit in the top bar and the categories don't fit on the screen. Each click adds the set again. The development browser has its own profile, so the samples never mix with your real bookmarks. The sets are in `src/lib/sample.ts`.

## Changelog

[CHANGELOG.md](CHANGELOG.md) tells users how the extension changed. It is not a list of merged pull requests; the commit history already is one. Write entries for users, not developers, and leave out changes they won't notice, like CI, tests or refactoring.

New entries go under **Unreleased**, in one of these sections: Breaking changes, Features, Improvements, Bug fixes. If a change takes several pull requests, give it one entry describing the net effect. Start the entry with a short bold line saying what changed, add a sentence or two of detail at most, and link the issue. How a feature works belongs in the README, not here.

```md
- **The top bar fits any number of spaces.** Tabs that don't fit are listed under **N more ▾** instead of widening the page ([#55](https://github.com/joaotav/chickadee/issues/55))
```

At a release, the Unreleased entries move under the new version number, with the biggest changes first in each section, and a line under the version heading sums up the release. Versions up to 0.2.0 were written before this style.

## Releasing

Releases are tagged on `main` and published as GitHub releases with both browsers' builds attached.

1. In a pull request, set the version with `npm version <version> --no-git-tag-version`, which updates `package.json` and `package-lock.json`, and move the CHANGELOG's Unreleased entries under a `## <version> - <date>` heading with a line summing up the release, leaving an empty Unreleased above it. Merge it.
2. On an up-to-date `main`, sign the Firefox build. It needs the JWT issuer (the API key) and JWT secret from [addons.mozilla.org](https://addons.mozilla.org/developers/addon/api/key/), which stay out of the repo. `read -rs` takes each one without showing it or saving it in the shell's history. Paste the key, press Enter, then do the same for the secret:

   ```sh
   git switch main && git pull
   read -rs WEB_EXT_API_KEY && read -rs WEB_EXT_API_SECRET && export WEB_EXT_API_KEY WEB_EXT_API_SECRET
   npm run sign:firefox     # the signed .xpi lands in .output/signed/
   ```

   Mozilla signs an unlisted add-on automatically, usually within minutes. The upload includes the source zip, since the build is minified. AMO refuses a version it has already signed, so every upload needs a new version.
3. Build the Chrome zip with `npm run zip`. The manifest's `key` keeps the extension ID the same on every computer.
4. Tag the release and attach both files. `.output/signed/` keeps the `.xpi` of earlier versions too, so the commands pick this version's by name and give it the same name pattern as the Chrome zip. The release notes are the version's CHANGELOG section, with how to install it added after the summary line, written to a file outside the repo:

   ```sh
   V=$(node -p "require('./package.json').version")
   cp .output/signed/*-$V.xpi .output/chickadee-$V-firefox.xpi
   git tag -s v$V -m v$V && git push origin v$V
   gh release create v$V .output/chickadee-$V-firefox.xpi .output/chickadee-$V-chrome.zip --title "Chickadee $V" --notes-file /tmp/notes-$V.md
   ```

5. Close the version's milestone, and open one for the next release with its issues.

The extension icon is drawn in `src/assets/icon.svg`. After changing it, run `node scripts/render-icons.mjs` to update the PNG sizes in `public/icon/`.
