/** Every balance number of the rules. A number only one level needs belongs in that level's file. */
export const TUNING = {
    /** How many steps of the floor grid a thing is wide and high. Two things closer than this, in both directions, lie over each other. */
    thingSteps: 2,
    /** How many positions the solver looks at before it gives up on a level. */
    solverPositions: 200000
} as const;
