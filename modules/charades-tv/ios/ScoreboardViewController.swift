import UIKit

/** What JavaScript sends: everything the board says, already in the phone's language. */
struct TvPayload: Decodable, Equatable {
  struct Row: Decodable, Equatable {
    let name: String
    /** "#RRGGBB" */
    let color: String
    let score: Int?
    /** The team holding the phone right now. */
    let active: Bool?
    let winner: Bool?
  }

  /** Small line at the top: the app name, or where a tournament stands. */
  let title: String
  let headline: String
  let detail: String?
  /** Time left in the round, "0:42", or nil between rounds. */
  let clock: String?
  let rows: [Row]
  /** The game is over and someone won. */
  let celebrate: Bool?
}

/**
 The board itself, sized for a TV across the room.

 Laid out for 1080 points of height and scaled from there. A row is rebuilt
 only when the rows change, so the clock ticking each second does not make
 the table flicker.
 */
final class ScoreboardViewController: UIViewController {
  private let scale: CGFloat
  private var payload: TvPayload?
  private var shownRows: [TvPayload.Row]?

  private let titleLabel = UILabel()
  private let headlineLabel = UILabel()
  private let detailLabel = UILabel()
  private let clockLabel = UILabel()
  private let rowsStack = UIStackView()

  private static let background = UIColor(red: 10 / 255, green: 10 / 255, blue: 13 / 255, alpha: 1)
  private static let surface = UIColor(red: 22 / 255, green: 22 / 255, blue: 27 / 255, alpha: 1)
  private static let bone = UIColor(red: 1, green: 249 / 255, blue: 240 / 255, alpha: 1)
  private static let muted = UIColor(white: 1, alpha: 0.6)
  private static let brand = UIColor(red: 1, green: 229 / 255, blue: 0, alpha: 1)

  init(scale: CGFloat) {
    self.scale = scale
    super.init(nibName: nil, bundle: nil)
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = Self.background

    titleLabel.font = font(30, .heavy)
    titleLabel.textColor = Self.muted
    headlineLabel.font = font(84, .black)
    headlineLabel.textColor = Self.bone
    headlineLabel.numberOfLines = 2
    headlineLabel.adjustsFontSizeToFitWidth = true
    headlineLabel.minimumScaleFactor = 0.5
    detailLabel.font = font(40, .bold)
    detailLabel.textColor = Self.muted
    clockLabel.font = UIFont.monospacedDigitSystemFont(ofSize: 120 * scale, weight: .black)
    clockLabel.textColor = Self.bone
    clockLabel.setContentHuggingPriority(.required, for: .horizontal)
    clockLabel.setContentCompressionResistancePriority(.required, for: .horizontal)

    let header = UIStackView(arrangedSubviews: [titleLabel, headlineLabel, detailLabel])
    header.axis = .vertical
    header.alignment = .leading
    header.spacing = 10 * scale

    let top = UIStackView(arrangedSubviews: [header, clockLabel])
    top.axis = .horizontal
    top.alignment = .top
    top.spacing = 40 * scale

    rowsStack.axis = .vertical
    rowsStack.spacing = 18 * scale

    let spacer = UIView()
    spacer.setContentHuggingPriority(.defaultLow, for: .vertical)

    let root = UIStackView(arrangedSubviews: [top, rowsStack, spacer])
    root.axis = .vertical
    root.spacing = 48 * scale
    root.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(root)

    let guide = view.safeAreaLayoutGuide
    NSLayoutConstraint.activate([
      root.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 96 * scale),
      root.trailingAnchor.constraint(equalTo: guide.trailingAnchor, constant: -96 * scale),
      root.topAnchor.constraint(equalTo: guide.topAnchor, constant: 72 * scale),
      root.bottomAnchor.constraint(equalTo: guide.bottomAnchor, constant: -72 * scale),
    ])

    apply()
  }

  func show(_ payload: TvPayload) {
    guard payload != self.payload else { return }
    self.payload = payload
    if isViewLoaded { apply() }
  }

  private func apply() {
    guard let payload else {
      titleLabel.text = nil
      headlineLabel.text = "Charades"
      detailLabel.text = nil
      clockLabel.text = nil
      return
    }

    titleLabel.text = payload.title.uppercased()
    headlineLabel.text = payload.headline
    headlineLabel.textColor = payload.celebrate == true ? Self.brand : Self.bone
    detailLabel.text = payload.detail
    detailLabel.isHidden = payload.detail == nil
    clockLabel.text = payload.clock
    clockLabel.isHidden = payload.clock == nil

    if shownRows != payload.rows {
      shownRows = payload.rows
      rowsStack.arrangedSubviews.forEach { $0.removeFromSuperview() }
      // Fewer rows get taller ones, so two teams fill the screen and six still fit.
      let rowHeight = min(170, 640 / CGFloat(max(payload.rows.count, 1))) * scale
      for row in payload.rows {
        rowsStack.addArrangedSubview(makeRow(row, height: rowHeight))
      }
    }
  }

  private func makeRow(_ row: TvPayload.Row, height: CGFloat) -> UIView {
    let tint = UIColor(hex: row.color) ?? Self.muted
    let container = UIView()
    container.backgroundColor = Self.surface
    container.layer.cornerRadius = 28 * scale
    container.layer.borderWidth = row.active == true || row.winner == true ? 6 * scale : 0
    container.layer.borderColor = (row.winner == true ? Self.brand : tint).cgColor
    container.heightAnchor.constraint(equalToConstant: height).isActive = true

    let swatch = UIView()
    swatch.backgroundColor = tint
    swatch.layer.cornerRadius = 14 * scale
    swatch.widthAnchor.constraint(equalToConstant: 28 * scale).isActive = true
    swatch.heightAnchor.constraint(equalToConstant: height * 0.55).isActive = true

    let name = UILabel()
    name.text = row.winner == true ? "\u{1F451} \(row.name)" : row.name
    name.font = font(min(64, height / scale * 0.42), .heavy)
    name.textColor = Self.bone
    name.adjustsFontSizeToFitWidth = true
    name.minimumScaleFactor = 0.5

    let score = UILabel()
    score.text = row.score.map(String.init)
    score.font = UIFont.monospacedDigitSystemFont(ofSize: min(110, height / scale * 0.7) * scale, weight: .black)
    score.textColor = row.winner == true ? Self.brand : Self.bone
    score.textAlignment = .right
    score.setContentHuggingPriority(.required, for: .horizontal)
    score.setContentCompressionResistancePriority(.required, for: .horizontal)

    let line = UIStackView(arrangedSubviews: [swatch, name, score])
    line.axis = .horizontal
    line.alignment = .center
    line.spacing = 28 * scale
    line.translatesAutoresizingMaskIntoConstraints = false
    container.addSubview(line)
    NSLayoutConstraint.activate([
      line.leadingAnchor.constraint(equalTo: container.leadingAnchor, constant: 36 * scale),
      line.trailingAnchor.constraint(equalTo: container.trailingAnchor, constant: -44 * scale),
      line.centerYAnchor.constraint(equalTo: container.centerYAnchor),
    ])
    return container
  }

  private func font(_ size: CGFloat, _ weight: UIFont.Weight) -> UIFont {
    let base = UIFont.systemFont(ofSize: size * scale, weight: weight)
    guard let rounded = base.fontDescriptor.withDesign(.rounded) else { return base }
    return UIFont(descriptor: rounded, size: size * scale)
  }
}

private extension UIColor {
  convenience init?(hex: String) {
    var text = hex.trimmingCharacters(in: .whitespaces)
    if text.hasPrefix("#") { text.removeFirst() }
    guard text.count == 6, let value = UInt32(text, radix: 16) else { return nil }
    self.init(
      red: CGFloat((value >> 16) & 0xFF) / 255,
      green: CGFloat((value >> 8) & 0xFF) / 255,
      blue: CGFloat(value & 0xFF) / 255,
      alpha: 1
    )
  }
}
