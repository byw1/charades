/**
 * The home screen widget: the deck of the day.
 *
 * Built by @bacons/apple-targets into its own app extension target at
 * prebuild (bundle id com.bywilliaml.charades.widget). Everything it shows is
 * worked out on the phone from the date and decks.json, so it needs no App
 * Group or other entitlement, and never talks to the app or the network.
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = () => ({
  type: 'widget',
  name: 'CharadesWidget',
  displayName: 'Charades',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  colors: {
    $accent: '#FFE500',
    $widgetBackground: '#0A0A0D',
  },
});
