# 3. Rules & mechanics

What the player can do, what happens, and when a level ends. The code of these rules is `src/core/`; a rule changes here and there at the same time.

Reference: *Tidy House: Room Sort Puzzle* (Shycheese). What is known of it: tap things in a messy room, a thing that fits a basket goes
into it, a thing that fits none goes to a small tray, a full tray ends the round, filling every basket wins. Everything beyond that
below is our own guess and carries the badge "Trying out".

## 3.1 Picking things up <Badge type="tip" text="Live" />

The room is full of things. Each thing has a kind (sock, book, cup ...). The player taps a thing that lies free.

1. The thing goes into an open basket that asks for its kind and still has room. With two such baskets, the one further left.
2. If no open basket asks for it, it goes to the tray.
3. A tap on a thing that is not free does nothing: the thing shakes.

## 3.2 Things lying on top of each other <Badge type="warning" text="Trying out" />

Things lie in layers. A thing is free when nothing of a higher layer lies over any part of it. Taking a thing away may free the
things under it. Covered things are shown darker, so the player can plan.

A thing is two steps wide and two steps high on the floor grid; a higher layer is usually shifted by one step, so that one thing
can hold down up to four.

## 3.3 Baskets <Badge type="warning" text="Trying out" />

Baskets stand in a queue. Each asks for one kind and a number of things. Only the first few are open (the level says how many).

1. A basket that has all its things is done and leaves.
2. The next basket of the queue takes its place.
3. Things of that kind waiting in the tray move into the new basket by themselves, oldest first. This may finish it at once, and
   the next one comes.

The player sees the open baskets and the kinds of the next ones.

## 3.4 The tray <Badge type="tip" text="Live" />

The tray has a few places (the level says how many). It is the only way to get at a thing lying under things nobody asks for yet.

## 3.5 Winning and losing <Badge type="tip" text="Live" />

- **Win:** every basket of the queue is done. The room is then empty: a level holds exactly the things its baskets ask for.
- **Lose:** the tray is full after a move. A move that fills the last basket still wins.

There is no clock and no number of moves. <Badge type="warning" text="Trying out" />

## 3.6 What a level sets

| Part | What |
|---|---|
| Things | Kind, place on the floor grid and layer of each thing |
| Baskets | The queue: kind and number of each basket |
| Open | How many baskets are open at once |
| Tray | How many places the tray has |

## 3.7 Not in yet <Badge type="warning" text="Coming soon" />

- Helpers that cost coins (take a thing back, empty the tray, shuffle).
- Things that are not asked for by any basket (decor), rooms with a picture behind, a search view that scrolls.
