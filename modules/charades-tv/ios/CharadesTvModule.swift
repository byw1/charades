import ExpoModulesCore

/**
 The TV scoreboard, as seen from JavaScript.

 JavaScript decides what the board says and sends it as JSON; this side only
 finds the TV and draws. When no TV is connected an update is kept, so the
 board is right the moment one appears.
 */
public final class CharadesTvModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CharadesTv")

    Events("onConnectionChange")

    OnCreate {
      TvScreenManager.shared.onChange = { [weak self] connected in
        self?.sendEvent("onConnectionChange", ["connected": connected])
      }
      TvScreenManager.shared.start()
    }

    OnDestroy {
      TvScreenManager.shared.onChange = nil
    }

    Function("isConnected") { () -> Bool in
      TvScreenManager.shared.isConnected
    }

    Function("update") { (json: String) in
      guard let data = json.data(using: .utf8),
            let payload = try? JSONDecoder().decode(TvPayload.self, from: data) else {
        return
      }
      DispatchQueue.main.async {
        TvScreenManager.shared.show(payload)
      }
    }
  }
}
