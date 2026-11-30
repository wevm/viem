---
"viem": patch
---

pr: #5586

Fixed malformed JSON from the `ipc` transport escaping the socket data listener instead of closing the socket and rejecting pending requests.
