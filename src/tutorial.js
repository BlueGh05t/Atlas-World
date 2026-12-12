// First-time tutorial: a few friendly steps, worded for each player's controls.
import { I } from './blocks.js';

const TEXT = {
  kbm: [
    'Press 1 to hold your pickaxe',
    'Hold the left mouse button on a block to dig it',
    'Press 3 to hold planks, then right-click to place one',
    'Press E to open your backpack, then press Make on Sticks',
    'Press E to close it. Now explore! Find places and treasure chests',
  ],
  arrows: [
    'Press ] until you hold your pickaxe',
    'Hold . (period) on a block to dig it',
    'Press ] to hold planks, then press , (comma) to place one',
    'Press P to open your backpack, then Enter to make Sticks',
    'Press P to close it. Now explore! Find places and treasure chests',
  ],
  touch: [
    'Tap the pickaxe at the bottom to hold it',
    'Press and hold on a block to dig it',
    'Tap the planks, then tap the ground to place one',
    'Tap the backpack button, then tap Make on Sticks',
    'Close the backpack. Now explore! Find places and treasure chests',
  ],
  pad: [
    'Press LB or RB until you hold your pickaxe',
    'Hold RT on a block to dig it',
    'Choose planks with LB or RB, then press LT to place one',
    'Press Y to open your backpack, then A to make Sticks',
    'Press Y to close it. Now explore! Find places and treasure chests',
  ],
};
export const TUT_STEPS = 5;

export function tutorialText(scheme, step) { return (TEXT[scheme] || TEXT.kbm)[step]; }

// returns true when the step is satisfied by the event
export function tutorialCheck(step, ev, p) {
  switch (step) {
    case 0: return ev === 'tick' && [I.WOOD_PICK, I.STONE_PICK, I.IRON_PICK, I.GEM_PICK].includes(p.held());
    case 1: return ev === 'break';
    case 2: return ev === 'place';
    case 3: return ev === 'craft';
    case 4: return ev === 'close';
    default: return false;
  }
}
