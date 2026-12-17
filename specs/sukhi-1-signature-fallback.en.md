---
id: sukhi-1
version: 1
language: en
original: false
translated-from: 1
topics: signatures, delivery
translators: nyanrus
assisted-by: Claude Sonnet 5.5
license: CC-BY-4.0
---
# sukhi-1: Signature scheme fallback

- Status: Draft. Implemented in `delivery/lib/sukhi_delivery/delivery/sig_spec.ex` and `worker.ex`.
- Identifier: `https://spec.sukhi.social/sukhi-1/1`
- Builds on: RFC 9421 (HTTP Message Signatures), draft-cavage-http-signatures-12.
- Terms, and what MUST / SHOULD / MAY mean: [How to read the specifications](how-to-read.en.md). Original (Japanese): [how-to-read.md](how-to-read.md).

## In one paragraph

This specification writes down what is called double knocking.

When a server sends an activity to another server, it signs the HTTP request. There are two ways to write that signature, and the sender cannot know which one the receiver accepts until it tries. So the sender tries one, and **only if the receiver answers 400 or 401** it tries the other, once. It then remembers which one worked for that receiver.

## The problem

Call the two schemes the **RFC 9421 scheme** (the new standard; the `Signature-Input` header marks it) and the **cavage scheme** (the older way). A receiver accepts only the RFC 9421 scheme, only the cavage scheme, or both.

- Always sending the RFC 9421 scheme fails for receivers that accept only the cavage scheme.
- Always sending both doubles the traffic to every receiver.
- Neither specification tells a sender how to find out which one a receiver accepts.

So a "try, and change if refused" procedure has to be written down.

## Sender rules

1. For a receiver the sender knows nothing about, the sender SHOULD sign with the RFC 9421 scheme first. Starting with the cavage scheme is also fine, because rule 2 makes delivery work either way.
   - Reason: RFC 9421 is the new standard, and the more servers send it, the more it spreads. The author thinks a standard is easier to extend later and stays clear in the future.
   - Another reason: if a sender tries the cavage scheme first, a receiver that later learns the RFC 9421 scheme still succeeds with cavage every time, so it stays on cavage. If the sender tries the RFC 9421 scheme first, it moves to it by itself once the receiver supports it.
2. If the receiver's inbox answers **400 or 401**, the sender MUST send the same activity once more, signed with the other scheme.
   - Reason: without this rule, a sender and a receiver with no scheme in common can never talk.
3. For any other status (403, 404, 410, 429, 5xx, and so on) the sender SHOULD NOT resend.
   - Reason: these statuses do not mean "wrong scheme". A resend would not fix the problem and would only add traffic.
4. When the second request is accepted, the sender SHOULD remember the accepted scheme for that receiver. The memory MAY expire after 7 days. When it expires, start again at rule 1.
   - Reason: a short time lets the sender notice soon when a receiver that spoke only cavage starts to accept RFC 9421. A long time means a cavage-only receiver costs one extra request about once a week.
5. When both requests are refused, the sender SHOULD NOT remember anything.
   - Reason: if the cause were the scheme, one of the two would have passed. Both failing points to a key, a clock difference, or a block.
6. While a memory exists, the sender SHOULD send with the remembered scheme. Unless 400 or 401 comes back, that is one request per delivery. If the remembered scheme is refused, the sender sends once more with the other scheme, as in rule 2.

### What this guarantees

Let S be the set of schemes the receiver accepts. If S contains the RFC 9421 scheme or the cavage scheme, delivery succeeds within 2 requests. After the sender has remembered, it succeeds in 1 request every time. If S is empty, both requests are refused, and by rule 5 nothing is remembered.

## What the signature covers

- RFC 9421 scheme: `@method @target-uri @authority host date content-digest`
- cavage scheme: `(request-target) host date digest content-type`
- For a request with a body, the digest of that scheme MUST be inside the signed set. Being present in the request is not enough.
  - Reason: if the digest is not signed, someone can replace the body and the signature stays valid.

## Receiver rules

1. A request with a `Signature-Input` header MUST be checked as the RFC 9421 scheme. Any other signed request MUST be checked as the cavage scheme.
2. A request with a body MUST be refused when its digest is not in the signed set.
3. The accepted clock difference SHOULD be at least 300 seconds. sukhi uses 3600. (No reason for these two numbers is written down yet.)
4. A refused signature MUST be answered with 400 or 401.
   - Reason: the sender decides whether to retry (sender rule 2) from this status. Any other status stops the fallback.

## When fetching an actor

A signed GET that fetches an actor (authorized fetch) MAY always use the cavage scheme. sukhi does. Every receiver seen so far accepts it. Revisit this when that stops being true.

## Open points

- RFC 9421 has `Accept-Signature`, a way for a receiver to announce what it accepts. No ActivityPub server is known to send it, so this specification does not depend on it.
- The 7-day figure comes from sukhi's settings. It has not been tuned against measurements.
- The "at least 300 seconds" for the clock difference, and sukhi's 3600, have no written reason.
