/** Color themes and app icons, unlocked by playing. */
export const looks = {
  colorHeading: 'Color theme',
  iconHeading: 'App icon',
  note_one: '{count} of {total} unlocked. Play more to unlock the rest.',
  note_other: '{count} of {total} unlocked. Play more to unlock the rest.',
  names: {
    sunshine: 'Sunshine',
    bubblegum: 'Bubblegum',
    electric: 'Electric',
    lagoon: 'Lagoon',
    grape: 'Grape',
    gold: 'Gold',
  },
  /** How each look is earned, shown while it is locked. */
  unlock: {
    sunshine: 'Yours from the start.',
    bubblegum: 'Play your first game.',
    electric: 'Play 3 games.',
    lagoon: 'Guess 50 cards.',
    grape: 'Get 10 cards in one round.',
    gold: 'Play 10 games.',
  },
  locked: {
    title: '🔒 {name} is locked',
    progress: 'So far: {done} of {needed}.',
  },
  lockedA11y: '{name}, locked',
  iconA11y: '{name} app icon',
  switch: {
    title: 'Switch to {name}?',
    message: 'The app restarts for a second to repaint. Your game, decks and settings are all kept.',
    cancel: 'Not now',
    confirm: 'Switch',
  },
  iconFailed: {
    title: 'Couldn’t change the icon',
    message: 'Try again in a moment.',
  },
  unlocked: {
    title_one: 'New look unlocked!',
    title_other: 'New looks unlocked!',
    message_one: '{names}: a new color theme and app icon. Try it in Settings.',
    message_other: '{names}: new color themes and app icons. Try them in Settings.',
    later: 'Later',
    open: 'Try it',
  },
} as const;
