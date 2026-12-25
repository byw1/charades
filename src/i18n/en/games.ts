/**
 * Speed run, hot potato, all-play steal cards and power-ups: the game types
 * and twists added together, kept in one place so they travel together.
 */
export const games = {
  modes: {
    /** Game mode chip on the house rules screen; label a word or two, help a few words */
    speedRun: { label: 'Speed run', help: 'Clear 10, fast' },
    hotPotato: { label: 'Hot potato', help: 'Pass it before it blows' },
    /** Game mode tab on the home screen, keep to one or two short words */
    speedRunTab: 'Speed Run',
    hotPotatoTab: 'Hot Potato',
    /** Hint under the home screen's play button */
    speedRunHint: 'Tap to play · clear 10 cards fast',
    hotPotatoHint: 'Tap to play · pass it before it blows',
  },
  extras: {
    /** House rule chip: some cards any team can shout out and steal */
    allPlay: {
      label: 'Steal cards',
      detail: 'Any team can grab some',
      a11yOn: 'Steal cards, on',
      a11yOff: 'Steal cards, off',
    },
    /** House rule chip: each team gets one skip, one freeze and one double a game */
    powerUps: {
      label: 'Power-ups',
      detail: 'Skip, freeze, double',
      a11yOn: 'Power-ups, on',
      a11yOff: 'Power-ups, off',
    },
  },
  intro: {
    /** overline pill, all caps */
    speedRunOverline: 'SPEED RUN',
    /** {count} is how many cards to clear */
    speedRunTitle: 'Clear {count} cards',
    speedRunRule: 'Get {count} as fast as you can. Pass all you like. Every second left over is a bonus point.',
    /** overline pill, all caps */
    hotPotatoOverline: 'HOT POTATO',
    hotPotatoTitle: 'Don’t get caught holding it',
    hotPotatoRule:
      'Hold the phone where you can see it and describe. The moment your team gets it, pass the phone to the next team. A hidden timer is ticking: whoever holds it when it blows loses.',
    hotPotatoRuleSolo:
      'Hold the phone where you can see it and describe. The moment someone gets it, pass the phone on. A hidden timer is ticking: don’t be holding it when it blows.',
    /** headline on the countdown screen in hot potato: the phone is held in the hand, not on a forehead */
    hotPotatoWho: 'Hold it, describe it',
    hotPotatoHint: 'Got it? Throw the card right, then pass the phone. Left to pass the card',
    /** overline pill, all caps: shown before the first round when steal cards are on */
    allPlayOverline: 'STEAL CARDS',
    allPlayTitle: 'Watch for All Play',
    allPlayRule: 'Some cards are for everyone. Any team can shout the answer, and if another team gets there first, they steal the point.',
    /** overline pill, all caps: shown before the first round when power-ups are on */
    powerUpsOverline: 'POWER-UPS',
    powerUpsTitle: 'One of each, each team',
    powerUpsRule: 'Skip a card for free, freeze the clock for 10 seconds, or make the next card worth double. Spend them whenever you like.',
  },
  play: {
    /** pill for the room in a speed run: cards still to clear */
    speedRunLeft_one: '🏁 {count} to go',
    speedRunLeft_other: '🏁 {count} to go',
    /** huge text when a speed run's last card is got; keep very short */
    speedRunCleared: 'Cleared!',
    /** big banner after a card is got in hot potato; {team} is the team to pass the phone to */
    passTo: 'Pass to {team}!',
    /** big banner after a card is got in hot potato with no teams */
    passOn: 'Pass it on!',
    /** pill: who has the phone in hot potato */
    holding: '🔥 {team}',
    /** huge text when the hot potato timer runs out; keep very short */
    boom: 'BOOM!',
    /** banner on an all-play card, all caps, keep very short */
    allPlay: '⚡ ALL PLAY',
    /** under the all-play banner */
    allPlayHint: 'Anyone can shout it',
    /** button on an all-play card: another team got it; {team} is that team */
    stolenBy: '{team} got it',
    /** shown briefly when another team steals a card */
    stolen: 'Stolen by {team}!',
    /** power-up buttons, keep to one short word */
    skip: 'Skip',
    freeze: 'Freeze',
    double: 'Double',
    /** screen reader label for a power-up button; {name} is the power-up */
    powerUpA11y: 'Use {name}. One a game.',
    /** pill while double points is waiting for the next card */
    doubleArmed: '✖️2 next card',
    /** pill while the freeze power-up holds the clock */
    frozen: '🧊 Frozen',
  },
  recap: {
    /** speed run cleared; {seconds} taken, {bonus} the time bonus points */
    speedRunCleared: '🏁 Cleared in {seconds}s · +{bonus} time bonus',
    speedRunShort_one: '🏁 {count} card short. No time bonus this time.',
    speedRunShort_other: '🏁 {count} cards short. No time bonus this time.',
    /** {team} is the team holding the phone when the hot potato timer ran out */
    boomTeam: '💥 {team} got caught holding it. Everyone else scores a point.',
    boomSolo: '💥 Boom! Whoever was holding it, that’s on you.',
    stolen_one: '⚡ {count} card stolen by another team',
    stolen_other: '⚡ {count} cards stolen by another team',
    /** {list} is the power-ups used, joined with commas */
    powerUps: '🎒 Used: {list}',
  },
} as const;
