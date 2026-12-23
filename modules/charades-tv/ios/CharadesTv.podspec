Pod::Spec.new do |s|
  s.name           = 'CharadesTv'
  s.version        = '1.0.0'
  s.summary        = 'Puts the Charades scoreboard on a TV over AirPlay or a cable.'
  s.description    = 'Draws a scoreboard on an external display while the phone keeps the game.'
  s.license        = 'AGPL-3.0'
  s.author         = 'William Lee'
  s.homepage       = 'https://github.com/byw1/charades'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/byw1/charades.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
