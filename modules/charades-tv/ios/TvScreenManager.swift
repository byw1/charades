import UIKit

/**
 Finds an external display and keeps a scoreboard window on it.

 When a phone mirrors to a TV over AirPlay or a cable, iOS hands the app the
 TV as a second screen. Putting a window there replaces the mirrored phone
 with the scoreboard, so the room sees the score and never the card on the
 holder's forehead. Taking the window away puts mirroring back.

 Today's app uses the classic app life cycle, where the TV arrives as a
 `UIScreen`. The scene life cycle is handled too, for when the app moves to
 it: there the TV arrives as a non-interactive external display scene.

 Everything here runs on the main thread.
 */
final class TvScreenManager {
  static let shared = TvScreenManager()

  var onChange: ((Bool) -> Void)?

  private var window: UIWindow?
  private var controller: ScoreboardViewController?
  private var latest: TvPayload?
  private var observing = false

  private let lock = NSLock()
  private var connected = false

  /** Safe to read from any thread. */
  var isConnected: Bool {
    lock.lock()
    defer { lock.unlock() }
    return connected
  }

  func start() {
    DispatchQueue.main.async {
      self.observe()
      self.attachIfAvailable()
    }
  }

  func show(_ payload: TvPayload) {
    latest = payload
    controller?.show(payload)
  }

  private func observe() {
    guard !observing else { return }
    observing = true
    let center = NotificationCenter.default

    center.addObserver(forName: UIScreen.didConnectNotification, object: nil, queue: .main) { [weak self] note in
      guard let screen = note.object as? UIScreen else { return }
      self?.attach(to: screen)
    }

    center.addObserver(forName: UIScreen.didDisconnectNotification, object: nil, queue: .main) { [weak self] _ in
      guard let self else { return }
      // Whichever screen went, the board goes with it unless a TV is still there.
      self.detach()
      self.attachIfAvailable()
    }

    center.addObserver(forName: UIScene.willConnectNotification, object: nil, queue: .main) { [weak self] note in
      guard let scene = note.object as? UIWindowScene,
            scene.session.role == .windowExternalDisplayNonInteractive else { return }
      self?.attach(to: scene)
    }

    center.addObserver(forName: UIScene.didDisconnectNotification, object: nil, queue: .main) { [weak self] note in
      guard let self, let scene = note.object as? UIWindowScene,
            scene === self.window?.windowScene else { return }
      self.detach()
    }
  }

  private func attachIfAvailable() {
    let external = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .first { $0.session.role == .windowExternalDisplayNonInteractive }
    if let external {
      attach(to: external)
      return
    }
    if let screen = UIScreen.screens.first(where: { $0 !== UIScreen.main }) {
      attach(to: screen)
    }
  }

  private func attach(to scene: UIWindowScene) {
    guard window?.windowScene !== scene else { return }
    detach()
    let window = UIWindow(windowScene: scene)
    present(in: window, height: scene.screen.bounds.height)
  }

  private func attach(to screen: UIScreen) {
    guard screen !== UIScreen.main else { return }
    if let scene = UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.screen === screen && $0.session.role != .windowApplication }) {
      attach(to: scene)
      return
    }
    guard window?.screen !== screen else { return }
    detach()
    // The classic life cycle: a window is put on a screen directly.
    screen.overscanCompensation = .insetBounds
    let window = UIWindow(frame: screen.bounds)
    window.screen = screen
    present(in: window, height: screen.bounds.height)
  }

  private func present(in window: UIWindow, height: CGFloat) {
    let controller = ScoreboardViewController(scale: max(0.5, height / 1080))
    if let latest { controller.show(latest) }
    window.rootViewController = controller
    window.isHidden = false
    self.window = window
    self.controller = controller
    setConnected(true)
  }

  private func detach() {
    guard let window else { return }
    window.isHidden = true
    window.rootViewController = nil
    self.window = nil
    controller = nil
    setConnected(false)
  }

  private func setConnected(_ value: Bool) {
    lock.lock()
    let changed = connected != value
    connected = value
    lock.unlock()
    if changed { onChange?(value) }
  }
}
