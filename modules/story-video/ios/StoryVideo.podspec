Pod::Spec.new do |s|
  s.name           = 'StoryVideo'
  s.version        = '1.0.0'
  s.summary        = 'Turns a few still frames into a short MP4 for sharing to Stories.'
  s.description    = 'Encodes frames captured on the phone into an H.264 video with AVFoundation. Nothing leaves the phone.'
  s.author         = 'William Lee'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.license        = 'AGPL-3.0'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift}"
end
