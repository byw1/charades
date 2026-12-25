import AppIntents
import Foundation

// Siri and Shortcuts: "Hey Siri, start Charades".
//
// Copied into the app target at prebuild by plugins/withAppShortcuts.js: iOS
// only finds App Shortcuts compiled into the app itself. Each intent opens
// the app and leaves a request for JavaScript, which starts the game (see
// modules/charades-shortcuts and src/native/shortcuts.ts). No Siri
// entitlement is needed for App Shortcuts.

private let pendingStartKey = "charades.pendingStart"
private let startRequestNotification = Notification.Name("CharadesStartRequest")

@available(iOS 16.0, *)
private func requestStart(_ request: String) {
  UserDefaults.standard.set(request, forKey: pendingStartKey)
  NotificationCenter.default.post(name: startRequestNotification, object: nil)
}

@available(iOS 16.0, *)
struct StartCharadesIntent: AppIntent {
  static var title: LocalizedStringResource = "Start Charades"
  static var description = IntentDescription("Starts a game with today's deck.")
  static var openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    requestStart("play")
    return .result()
  }
}

@available(iOS 16.0, *)
struct StartDailyChallengeIntent: AppIntent {
  static var title: LocalizedStringResource = "Daily Challenge"
  static var description = IntentDescription("Starts today's 10-card challenge.")
  static var openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    requestStart("daily")
    return .result()
  }
}

@available(iOS 16.0, *)
struct CharadesAppShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: StartCharadesIntent(),
      phrases: [
        "Start \(.applicationName)",
        "Play \(.applicationName)",
        "Start a game of \(.applicationName)",
        "Let's play \(.applicationName)",
      ],
      shortTitle: "Start Charades",
      systemImageName: "theatermasks.fill"
    )
    AppShortcut(
      intent: StartDailyChallengeIntent(),
      phrases: [
        "Start the \(.applicationName) daily challenge",
        "Play today's \(.applicationName)",
        "\(.applicationName) daily challenge",
      ],
      shortTitle: "Daily Challenge",
      systemImageName: "calendar"
    )
  }
}
