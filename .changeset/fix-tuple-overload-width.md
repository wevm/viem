---
"viem": patch
---

Fixed overload resolution in `getAbiItem` picking a shorter tuple overload for a wider tuple argument. An array argument now has to match the tuple's width, and when several overloads match a named object, the one whose top-level tuple names cover the object's keys is preferred.
