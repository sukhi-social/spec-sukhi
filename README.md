# spec-sukhi

The home of the sukhi specifications, served at <https://spec.sukhi.social>.

Each specification covers behaviour that can be seen from outside a server and that no listed standard states.
The original is Japanese, and the Japanese is what counts. English is a translation, made so the specifications reach more people. If the two differ, the Japanese is right.

Start with [仕様の読み方](specs/how-to-read.md) ([English](specs/how-to-read.en.md)).

| Id | Title | Topics |
| --- | --- | --- |
| [sukhi-1](specs/sukhi-1-signature-fallback.md) ([English](specs/sukhi-1-signature-fallback.en.md)) | Signature scheme fallback | signatures, delivery |
| [sukhi-2](specs/sukhi-2-follower-sync-guard.md) ([English](specs/sukhi-2-follower-sync-guard.en.md)) | Safe reconciliation of followers collections | followers |
| [sukhi-3](specs/sukhi-3-legacy-quote-profile.md) ([English](specs/sukhi-3-legacy-quote-profile.en.md)) | Quote compatibility profile | quotes |
| [sukhi-4](specs/sukhi-4-signer-binding.md) ([English](specs/sukhi-4-signer-binding.en.md)) | Binding the signer to the claimed actor | signatures, security |

All four are drafts, and sukhi implements them. They moved here from
[`docs/specs`](https://github.com/sukhi-social/sukhi-fedi/tree/main/docs/specs) in sukhi-fedi,
where they were numbered `sukhi-0001` to `sukhi-0004`.

## Building the site

The pages are static HTML, built from the files in `specs/`. No script runs in them.

```
pnpm install
pnpm build      # writes dist/
```

`site/build.mjs` reads the front matter of each file for the id, version, topics and names, and writes:

- `/` and `/ja/`: the index, with the topics.
- `/sukhi-<number>/`: a guide to one specification. What it is for, its versions with a short summary of each, and who implements it.
- `/sukhi-<number>/<version>/`: the identifier page (the English translation, or the Japanese original while there is none). An older version says that a newer one exists.
- `/<lang>/sukhi-<number>-<title>/<version>/`: the readable URL.
- `/sukhi-<number>/diff/<a>..<b>/`: what changed between two versions, with the changed words marked.
- `/topics/<topic>/`, `/how-to-read/`, and the same under `/ja/`.

### Who the words are for

A specification is a letter to someone who has not met the author yet: a person who will build the thing.
The original may be written in the author's own words, a dialect included, and in the words the author likes best.
Because the letter has a reader, the author takes a little care that it reaches them. The care that is asked for is a bridge:
where a word means MUST, SHOULD or MAY, or where a number or a condition is given, a plain statement of it sits beside the author's words,
in terms any reader of the language knows. Nothing else has to change. Nothing here is a rule that rejects a text.

A dialect is named in `language` with a private-use part, for example `language: ja-x-oita`. The first part (`ja`) is what the build and
readers go by; the part after `x-` is a name the authors agree on (up to 8 letters), and means nothing to anyone else.
A writer who is still learning the language of the text says nothing special: that the text may be asked about and corrected
is understood from the start, and it is welcome.

### Original and translation

The file with no language in its name is the original: `specs/sukhi-<number>-<title>.md`, with `language: ja` and `original: true`.
A translation sits beside it as `specs/sukhi-<number>-<title>.en.md`, with `language: en`, `original: false` and
`translated-from: <version>`, the version of the original it was translated from. The build stops if a file breaks these rules.
A new original can be in another language later; the file names do not have to change.

### Versions

The file `specs/sukhi-<number>-<title>.md` is always the newest version. When a new version is written, copy the old one to
`specs/older/sukhi-<number>-<title>.v<version>.md` (and `.v<version>.en.md`) first. The front matter of every version has `version`,
and every version after the first needs `changes:`, one or two sentences on what changed. The guide and the diff page show it.

### Who implements it

`data/implementations.json` lists servers and the versions they implement. Add a server by pull request.

Topic names for each language are in `site/topics.json`. `.github/workflows/pages.yml` publishes `dist/` to GitHub Pages when `main` changes, and builds (without publishing) for a pull request.

## Identifiers

- A specification is named `sukhi-<number>`: `sukhi-1`, `sukhi-2`, … `sukhi-10000`.
  The number only counts the order of arrival. It has no zero padding, and it is compared as a number.
- A number is never reused, even when a specification is withdrawn.
- The identifier of a version is `https://spec.sukhi.social/sukhi-<number>/<version>`.
  This is the only canonical form. Nothing sits between the domain and `sukhi-<number>`.
- A reader matches only the `sukhi-<number>/<version>` part.

## URLs for people

- A readable URL puts the language first and a short English title after the number:
  `https://spec.sukhi.social/ja/sukhi-1-signature-fallback/1`.
  The title part may change. An old one redirects (301) to the current one.
- The language is never part of the identifier.
- A translation says which version of the Japanese original it was written from (`translated-from`). When the original moves ahead, the translation is seen to be behind.

## Topics

- A specification lists its topics at the top of its file, for example `topics: signatures, federation`.
- Each page shows its topics. `/topics/<topic>` lists the specifications that share one. The index page can filter by topic.
- Topic names in URLs are English. Pages show them in the reader's language.
- The index, and the declarations of what a server implements (FEP-844e, NodeInfo), come from the same source data.

## Who wrote it

The top of every specification file names the people behind it:

```
authors: <who wrote the original>
translators: <who wrote a translation; only in a translation file>
assisted-by: <an AI assistant that helped, with its name and model>
```

- Writers keep the copyright of what they wrote. Anyone who wants to publish the text under other terms
  (for example CC0, as in the FEP process) has to ask `authors` first, and `translators` for a translation.
- Pages show these names, so a reader knows whom to ask.
- `assisted-by` is there so that help from an AI assistant is not hidden. It does not replace `authors`.

## Licence

The text in this repository is licensed under
[Creative Commons Attribution 4.0 International](LICENSE) (CC BY 4.0).
A copy must credit the specification and its `authors` (and `translators`, for a translation).

## Not decided yet

- How a draft that changes under the same version number is shown (a date, and the hash below, are the candidates).
- Whether `/<version>` can be left out to mean the latest version.
- A hash of the original (Japanese) text, printed next to the identifier as a check. It would never be part of the name.
- A redirect from an old title in a readable URL to the current one. GitHub Pages has no redirect file, so it would be a small page for each old title. Not built yet.
- The licence for code (for example the checker). It will be chosen when code arrives here.
