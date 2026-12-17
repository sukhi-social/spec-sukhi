# spec-sukhi

The home of the sukhi specifications, served at <https://spec.sukhi.social>.

Each specification covers behaviour that can be seen from outside a server and that no listed standard states.
The normative text is English (STE-100). Translations sit beside it and are not normative.

This repository has no specification pages yet. They are moving here from
[`docs/specs`](https://github.com/sukhi-social/sukhi-fedi/tree/main/docs/specs) in sukhi-fedi.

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
- A translation says which version of the English text it was written from.

## Topics

- A specification lists its topics at the top of its file, for example `topics: signatures, federation`.
- Each page shows its topics. `/topics/<topic>` lists the specifications that share one. The index page can filter by topic.
- Topic names in URLs are English. Pages show them in the reader's language.
- The index, and the declarations of what a server implements (FEP-844e, NodeInfo), come from the same source data.

## Not decided yet

- Whether `/<version>` can be left out to mean the latest version.
- A hash of the normative English text, printed next to the identifier as a check. It would never be part of the name.
- The licence.
