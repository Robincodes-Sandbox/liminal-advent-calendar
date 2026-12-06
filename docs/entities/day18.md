# Day 18: The antlers

**The idea:** a blue mound heaves up onto the sill and a pair of pale antlers jerk out of it, forking and
forking again, an eye opening on every tip.

Door: 1x1. Room: green wallpaper (unchanged). Code: `public/js/horrors/day18.js`, f630fdc on master.
Material bone, presentFor 4.6, replayFrom 1.3.

## Robin's words

- No note on day 18 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

f630fdc is on master and was accepted by the coordinator in #72. Port it onto the shared system.

## What must exist

### Anatomy (branching, plus soft body)

- **Mound.** A blue soft body (a deformed sphere that breathes and heaves), shoving off the back wall.
- **Antlers.** Two, each a branching tree of four levels (lengths 0.38, 0.30, 0.23, 0.17; spreads 0.50, 0.46,
  0.42), every segment a chain of 20 rings. A brow tine thrust forward at each fork. Pale bone with a velvet
  roughness near the base.
- **Eyes.** One at each tip, the five-part instanced eye, opening when that tip stops growing.

### Static state

The mound sunk low in the box, short forked antler stubs on it, a closed eye bud on each stub.

### Presentation (4.6 s)

| t (s) | beat |
|---|---|
| 0.30 to 0.42 | The mound heaves up onto the sill. |
| 0.42 onward | The antlers fork level by level, every 0.42 s, the right one 0.21 s behind the left: each fork a snap then a creep. |
| as each tip stops | An eye opens on it and looks about on its own in quick snaps. |
| 2.72 | Dead stop (0.32 s). |
| 3.04 | All the eyes turn on you at once, the mound tosses, they blink down the tree. |
| after | They follow the pointer. Smooth sway, tips first. |

Proposal: the antlers may grow out past the door frame and over the calendar face, since they are free to
leave the room.

### Mouse-over and click

- Woken: the buds part a crack and look at the pointer; the antlers lean to it.
- Click: replay from 1.3.

### Light

None of its own. No run-time light.

### Sound cues

- snap at each fork (a few a second at most, so group the left and right if they fall close).
- creak as the mound heaves.
- thud at the dead stop; wet for the blink down the tree.

## Keep and drop

- **Keep:** all of f630fdc.

## Open questions for Robin

- Should the antlers grow beyond the door frame now that they may leave the room?
