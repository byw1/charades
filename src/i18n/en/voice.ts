/** Voice cards: recording your own voice for a card, and playing it back. */
export const voice = {
  card: {
    /** Small link under a card, keep short. */
    addVoice: '+ Voice',
    addVoiceHint: 'Record your voice for card {index}',
    /** Small link under a card that has a clip. */
    hasVoice: '🔊 Voice',
    hasVoiceHint: 'Card {index} has your voice. Play, record again or remove it',
  },
  menu: {
    title: 'Your voice',
    play: 'Play',
    rerecord: 'Record again',
    remove: 'Remove voice',
  },
  recorder: {
    title: 'Record your voice',
    sayIt: 'Say it your way',
    untitledCard: 'This card',
    explainer: 'Up to {seconds} seconds. It plays out loud the moment the room gets this card.',
    recordA11y: 'Start recording',
    stopA11y: 'Stop recording',
    tapToRecord: 'Tap to record',
    secondsLeft_one: '{count} second left',
    secondsLeft_other: '{count} seconds left',
    ready: 'Got it. Play it back, or tap to record again.',
    play: 'Play',
    remove: 'Remove',
    save: 'Use this',
    failedTitle: 'That didn’t record',
    failedBody: 'Something stopped the recording. Try again.',
    micOffTitle: 'Microphone is off',
    micOffBody: 'Turn on the microphone for Charades in Settings to record your voice.',
    openSettings: 'Open Settings',
  },
  recap: {
    playA11y: 'Play the voice for {card}',
  },
  shareNote_one: '🔊 {count} voice clip only travels in the file. Codes and links carry the words.',
  shareNote_other: '🔊 {count} voice clips only travel in the file. Codes and links carry the words.',
  validation: {
    bad: 'The voice clip on card {index} is not a recording the app can play.',
    tooLarge: 'The voice clip on card {index} is too long.',
  },
} as const;
