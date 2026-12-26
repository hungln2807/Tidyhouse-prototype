# 3. Rules & mechanics

What the player can do, what happens, and when a level ends. The code of these rules is `src/core/`; a rule changes here and there at the same time.

Reference: *Tidy House: Room Sort Puzzle* (Shycheese). The rules below were read off frames of its first two levels; what could not be
seen there carries the badge "Trying out". The pictures are our own.

## 3.1 Picking things up <Badge type="tip" text="Live" />

The room is one drawn picture, full of loose things. Each thing has a kind (magazine, photo, snacks ...). The player taps a thing that lies free.

1. A green check mark shows on it, and it flies into the open basket that asks for its kind and still has room. With two such baskets, the one further left.
2. If no open basket asks for it, it goes to the first free place of the tray.
3. A tap counts on the drawn part of a thing, not on the empty corners of its picture, and a little beside it still counts.

## 3.2 Things lying on top of each other <Badge type="tip" text="Live" />

Things overlap freely. A thing with another thing lying on it cannot be taken: a small bubble says "Blocked". It looks no different from a free one.
Taking the upper thing away frees it; nothing else moves.

A thing counts as lying on another when it hides at least 7 % of the other's picture. The level's file lists this for every thing (`under`);
`tools/level/place_level.py` works it out from the pictures. <Badge type="warning" text="Trying out" /> (the 7 %)

## 3.3 Baskets <Badge type="tip" text="Live" />

Baskets stand in a queue. Each asks for one kind and a number of things. Two are open.

1. A basket that has all its things gets a check mark and leaves; "NICE!" shows.
2. The next basket of the queue takes its place.
3. Things of that kind waiting in the tray fly into the new basket by themselves, oldest first. This may finish it at once, and the next one comes.

The third stand ("Unlock with Ad") and the "Fill" tag on a basket are shown as in the reference, but do nothing here. <Badge type="warning" text="Coming soon" />

## 3.4 The tray <Badge type="tip" text="Live" />

Five places under the baskets, and two more that an advert would unlock in the reference (shown, not usable). The tray is the only way
to get at a thing lying under things nobody asks for yet.

## 3.5 Winning and losing <Badge type="tip" text="Live" />

- **Win:** every basket of the queue is done; the room is empty and tidy. "All Sorted!" with a photo of the room, the time spent and three stars.
- **Lose:** the tray is full after a move. A move that fills the last basket still wins. The losing screen was not seen in the reference. <Badge type="warning" text="Trying out" />

The time is counted and shown at the end only. No number of moves. Stars: always three for now. <Badge type="warning" text="Trying out" />

## 3.6 What a level sets

| Part | What |
|---|---|
| Room, name | Which room picture, and what the room is called |
| Things | For each: kind, picture, where it lies, how big, how turned, and which things lie on it. Later in the list is drawn on top |
| Baskets | The queue: kind and number of each basket |
| Open | How many baskets are open at once |
| Tray | How many places the tray has |

## 3.7 Looking closer <Badge type="warning" text="Trying out" />

Two fingers pull the room bigger (up to 2.6 times) or push it back; one finger drags it while it is bigger. The baskets and the tray stay where they are.
A finger that moved is a drag, not a tap, so nothing is picked up by accident. On a computer the mouse wheel zooms.
The reference has pinch zoom; how far it goes there was not seen.

## 3.8 The first taps <Badge type="tip" text="Live" />

On the very first play of level 1 the screen goes dark except for one thing and the basket it belongs to, and a hand points at the thing.
Only that thing can be taken. After two such taps a bubble says "Alright, you take it from here!". (`?level=1&guide` shows it again.)

## 3.9 Not in yet <Badge type="warning" text="Coming soon" />

- Lives, and helpers for adverts or coins: fill a basket, more tray places, a third basket.
- Sounds are made-up tones, not the reference's.
