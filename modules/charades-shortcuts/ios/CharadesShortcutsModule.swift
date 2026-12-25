import ExpoModulesCore

/**
 Siri's requests, as seen from JavaScript.

 The App Intents themselves live in the app target (see
 app-target/CharadesAppShortcuts.swift and plugins/withAppShortcuts.js),
 because that is where iOS looks for them. When one runs it leaves its
 request in UserDefaults and posts a notification. A request made while
 JavaScript is listening arrives as an event; one made before (Siri
 launching the app cold) waits in UserDefaults for takePendingStart().
 Either way it is taken exactly once.
 */
public final class CharadesShortcutsModule: Module {
  static let defaultsKey = "charades.pendingStart"
  static let notification = Notification.Name("CharadesStartRequest")

  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("CharadesShortcuts")

    Events("onStartRequest")

    OnStartObserving {
      self.observer = NotificationCenter.default.addObserver(
        forName: CharadesShortcutsModule.notification,
        object: nil,
        queue: .main
      ) { [weak self] _ in
        guard let request = CharadesShortcutsModule.take() else { return }
        self?.sendEvent("onStartRequest", ["request": request])
      }
    }

    OnStopObserving {
      if let observer = self.observer {
        NotificationCenter.default.removeObserver(observer)
      }
      self.observer = nil
    }

    Function("takePendingStart") { () -> String? in
      CharadesShortcutsModule.take()
    }
  }

  static func take() -> String? {
    let defaults = UserDefaults.standard
    let request = defaults.string(forKey: defaultsKey)
    defaults.removeObject(forKey: defaultsKey)
    return request
  }
}
