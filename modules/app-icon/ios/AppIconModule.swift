import ExpoModulesCore
import UIKit

/**
 The home screen icon, as seen from JavaScript.

 The icons themselves are put in the app's asset catalog at build time by
 plugins/withAlternateAppIcons.js; this only asks iOS to switch between them.
 iOS shows its own "You have changed the icon" alert after a switch.
 */
public final class AppIconModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppIcon")

    AsyncFunction("isSupported") { () -> Bool in
      UIApplication.shared.supportsAlternateIcons
    }.runOnQueue(.main)

    /// The alternate icon in use, or nil for the main one.
    AsyncFunction("current") { () -> String? in
      UIApplication.shared.alternateIconName
    }.runOnQueue(.main)

    /// Switches to an alternate icon by name, or back to the main one with nil.
    AsyncFunction("set") { (name: String?, promise: Promise) in
      guard UIApplication.shared.supportsAlternateIcons else {
        promise.reject("ERR_APP_ICON_UNSUPPORTED", "This device cannot change the app icon.")
        return
      }
      if UIApplication.shared.alternateIconName == name {
        promise.resolve(nil)
        return
      }
      UIApplication.shared.setAlternateIconName(name) { error in
        if let error {
          promise.reject("ERR_APP_ICON_FAILED", error.localizedDescription)
        } else {
          promise.resolve(nil)
        }
      }
    }.runOnQueue(.main)
  }
}
