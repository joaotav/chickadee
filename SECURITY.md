# Security policy

## Supported versions

Fixes go into the next release. Only the [latest release](https://github.com/joaotav/chickadee/releases/latest) is supported, so update to it before reporting.

## Reporting a vulnerability

Please don't open a public issue for a security problem. Report it privately through [GitHub's private vulnerability reporting](https://github.com/joaotav/chickadee/security/advisories/new) instead, so it can be fixed before it's made public.

Include what you found, the steps to reproduce it, the Chickadee version and browser, and what an attacker could do with it. You'll get a reply as soon as possible, and the report stays private until a fix is released. Once it's out, the advisory is published, crediting you if you'd like.

## What Chickadee can access

These are the parts where a vulnerability would matter most:

- **Permissions:** `bookmarks` to read and change bookmarks, `storage` for its settings and metadata, `activeTab` to save the page you're on from the toolbar popup, and, in Chrome, `favicon` to show the icons Chrome has cached. `tabs` is optional, asked for only when you save all your open tabs.
- **No network access:** Chickadee has no host permissions and makes no network requests. Your bookmarks and settings stay in your browser, and sync only through the browser's own sync.
- **Imported files:** bookmarks files from other browsers and tools are parsed as untrusted input.
