Pod::Spec.new do |s|
  s.name           = 'CharadesShortcuts'
  s.version        = '1.0.0'
  s.summary        = 'Hands Siri shortcut requests to the Charades app.'
  s.description    = 'Passes "Start Charades" and the daily challenge shortcut from Siri to JavaScript.'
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
