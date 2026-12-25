Pod::Spec.new do |s|
  s.name           = 'AppIcon'
  s.version        = '1.0.0'
  s.summary        = 'Switches the Charades home screen icon.'
  s.description    = 'Sets one of the alternate app icons that plugins/withAlternateAppIcons.js puts in the build.'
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
