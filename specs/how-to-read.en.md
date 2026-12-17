---
language: en
original: false
translated-from: 1
license: CC-BY-4.0
---
# How to read the specifications

The specifications are written for readers who know basic logic ("if A then B", "not B, so not A") and nothing about ActivityPub. Terms are defined here, once. This is a translation of the Japanese original ([how-to-read.md](how-to-read.md)). If the two differ, the Japanese is right.

## Terms

| Term | Meaning here |
| --- | --- |
| server | One operator's installation that exchanges posts over ActivityPub. sukhi is one. |
| actor | The "who": something like a user account, named by a URL. |
| activity | The "did what": one message, such as "post this" or "follow that". |
| inbox | The URL where a server receives activities. |
| signature | A mark that proves the sender holds a certain key. Only the key's holder can make it. |
| digest | A short value computed from the body. If one character of the body changes, the digest changes. |

## MUST, SHOULD, MAY

The words follow RFC 2119 and are used to say how firmly a rule binds.

| Word | Meaning | If you skip it |
| --- | --- | --- |
| MUST | Follow it. | Others cannot talk to you, data is lost, or safety is lost. |
| SHOULD | Follow it unless you have a specific reason. | It still works, but others bear a cost or efficiency drops. |
| MAY | Your choice. | Nothing happens. It is only what sukhi does. |

MUST is used only where an implementation that copies the rules would otherwise fail to communicate, lose data, or become unsafe.
