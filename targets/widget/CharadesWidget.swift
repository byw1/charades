import SwiftUI
import WidgetKit

// The Charades home screen widget: today's deck, and a tap into today's
// daily challenge (charades://start/daily, handled in app/+native-intent.tsx).

@main
struct CharadesWidgetBundle: WidgetBundle {
  var body: some Widget {
    DeckOfTheDayWidget()
  }
}

struct DeckOfTheDayEntry: TimelineEntry {
  let date: Date
  let deck: WidgetDeck?
  let number: Int
}

struct DeckOfTheDayProvider: TimelineProvider {
  func placeholder(in context: Context) -> DeckOfTheDayEntry {
    entry(for: Date())
  }

  func getSnapshot(in context: Context, completion: @escaping (DeckOfTheDayEntry) -> Void) {
    completion(entry(for: Date()))
  }

  /// One entry now and one for each of the next seven midnights, so the deck
  /// changes on time without the app ever running.
  func getTimeline(in context: Context, completion: @escaping (Timeline<DeckOfTheDayEntry>) -> Void) {
    let calendar = Calendar.current
    let now = Date()
    var entries = [entry(for: now)]
    var midnight = calendar.startOfDay(for: now)
    for _ in 0..<7 {
      guard let next = calendar.date(byAdding: .day, value: 1, to: midnight) else { break }
      midnight = next
      entries.append(entry(for: midnight))
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }

  private func entry(for date: Date) -> DeckOfTheDayEntry {
    DeckOfTheDayEntry(date: date, deck: WidgetDeckList.shared.deckOfTheDay(date), number: dailyNumber(date))
  }
}

struct DeckOfTheDayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "DeckOfTheDay", provider: DeckOfTheDayProvider()) { entry in
      DeckOfTheDayView(entry: entry)
    }
    .configurationDisplayName(WidgetText.current.galleryTitle)
    .description(WidgetText.current.galleryDescription)
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
  }
}

struct DeckOfTheDayView: View {
  @Environment(\.widgetFamily) private var family
  let entry: DeckOfTheDayEntry

  private var text: WidgetText { WidgetText.current }
  private var background: Color { Color(hex: entry.deck?.accentColor ?? "#FFE500") }
  private var ink: Color { Color.readable(on: entry.deck?.accentColor ?? "#FFE500") }
  private var name: String { entry.deck?.name(for: WidgetText.language) ?? "Charades" }
  private var emoji: String { entry.deck?.emoji ?? "🃏" }

  var body: some View {
    content
      .widgetURL(URL(string: "charades://start/daily"))
      .containerBackground(for: .widget) {
        if family == .accessoryRectangular { Color.clear } else { background }
      }
  }

  @ViewBuilder
  private var content: some View {
    switch family {
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 1) {
        Text(text.overline).font(.caption2).bold().textCase(.uppercase)
        Text("\(emoji) \(name)").font(.headline).lineLimit(1)
        Text(text.daily(entry.number)).font(.caption2).lineLimit(1)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    case .systemMedium:
      HStack(spacing: 14) {
        Text(emoji).font(.system(size: 64))
        VStack(alignment: .leading, spacing: 4) {
          Text(text.overline).font(.caption).bold().textCase(.uppercase).opacity(0.75)
          Text(name).font(.system(size: 26, weight: .heavy, design: .rounded)).lineLimit(2).minimumScaleFactor(0.7)
          Spacer(minLength: 0)
          Text(text.daily(entry.number)).font(.subheadline).bold()
          Text(text.tapToPlay).font(.caption).opacity(0.75)
        }
        Spacer(minLength: 0)
      }
      .foregroundStyle(ink)
    default:
      VStack(alignment: .leading, spacing: 2) {
        Text(emoji).font(.system(size: 40))
        Spacer(minLength: 0)
        Text(text.overline).font(.caption2).bold().textCase(.uppercase).opacity(0.75)
        Text(name).font(.system(size: 20, weight: .heavy, design: .rounded)).lineLimit(2).minimumScaleFactor(0.6)
        Text(text.daily(entry.number)).font(.caption2).bold().opacity(0.8)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .foregroundStyle(ink)
    }
  }
}

/// The widget's few words, in the app's nine languages.
struct WidgetText {
  let overline: String
  let dailyFormat: String
  let tapToPlay: String
  let galleryTitle: String
  let galleryDescription: String

  func daily(_ number: Int) -> String { String(format: dailyFormat, number) }

  /// The phone's language, matched to one the app ships, as the app does.
  static let language: String = {
    for preferred in Locale.preferredLanguages {
      let tag = preferred.lowercased()
      if tag.hasPrefix("zh") { return "zh-Hans" }
      if tag.hasPrefix("pt") { return "pt-BR" }
      let code = String(tag.prefix(2))
      if ["en", "es", "fr", "de", "it", "ja", "ko"].contains(code) { return code }
    }
    return "en"
  }()

  static var current: WidgetText { all[language] ?? all["en"]! }

  static let all: [String: WidgetText] = [
    "en": WidgetText(overline: "Deck of the day", dailyFormat: "Daily challenge #%d", tapToPlay: "Tap to play 10 cards", galleryTitle: "Deck of the day", galleryDescription: "A new deck every day, and a tap into the daily challenge."),
    "es": WidgetText(overline: "Mazo del día", dailyFormat: "Reto diario n.º %d", tapToPlay: "Toca para jugar 10 tarjetas", galleryTitle: "Mazo del día", galleryDescription: "Un mazo nuevo cada día y el reto diario a un toque."),
    "fr": WidgetText(overline: "Paquet du jour", dailyFormat: "Défi du jour nº %d", tapToPlay: "Touchez pour jouer 10 cartes", galleryTitle: "Paquet du jour", galleryDescription: "Un nouveau paquet chaque jour, et le défi du jour en un geste."),
    "de": WidgetText(overline: "Deck des Tages", dailyFormat: "Tages-Challenge Nr. %d", tapToPlay: "Tippen für 10 Karten", galleryTitle: "Deck des Tages", galleryDescription: "Jeden Tag ein neues Deck und die Tages-Challenge mit einem Tipp."),
    "pt-BR": WidgetText(overline: "Baralho do dia", dailyFormat: "Desafio do dia nº %d", tapToPlay: "Toque para jogar 10 cartas", galleryTitle: "Baralho do dia", galleryDescription: "Um baralho novo por dia e o desafio do dia a um toque."),
    "it": WidgetText(overline: "Mazzo del giorno", dailyFormat: "Sfida del giorno n. %d", tapToPlay: "Tocca per giocare 10 carte", galleryTitle: "Mazzo del giorno", galleryDescription: "Un mazzo nuovo ogni giorno e la sfida del giorno a portata di tocco."),
    "ja": WidgetText(overline: "今日のデッキ", dailyFormat: "デイリーチャレンジ #%d", tapToPlay: "タップして10枚プレイ", galleryTitle: "今日のデッキ", galleryDescription: "毎日新しいデッキ。タップでデイリーチャレンジへ。"),
    "ko": WidgetText(overline: "오늘의 덱", dailyFormat: "오늘의 챌린지 #%d", tapToPlay: "눌러서 카드 10장 플레이", galleryTitle: "오늘의 덱", galleryDescription: "매일 새로운 덱, 누르면 오늘의 챌린지로."),
    "zh-Hans": WidgetText(overline: "今日卡组", dailyFormat: "每日挑战 #%d", tapToPlay: "点按玩10张卡", galleryTitle: "今日卡组", galleryDescription: "每天一个新卡组，点按进入每日挑战。"),
  ]
}

extension Color {
  /// A #RRGGBB colour; the app's yellow if it cannot be read.
  init(hex: String) {
    let rgb = Color.components(hex) ?? (1, 0.898, 0)
    self.init(red: rgb.0, green: rgb.1, blue: rgb.2)
  }

  /// Near-black or white, whichever reads better on the colour (as src/ui/contrast.ts).
  static func readable(on hex: String) -> Color {
    guard let (r, g, b) = components(hex) else { return Color(red: 0.04, green: 0.04, blue: 0.05) }
    func linear(_ c: Double) -> Double { c <= 0.03928 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
    let luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
    return luminance > 0.3 ? Color(red: 0.04, green: 0.04, blue: 0.05) : .white
  }

  private static func components(_ hex: String) -> (Double, Double, Double)? {
    let digits = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
    guard digits.count == 6, let value = UInt32(digits, radix: 16) else { return nil }
    return (Double((value >> 16) & 0xFF) / 255, Double((value >> 8) & 0xFF) / 255, Double(value & 0xFF) / 255)
  }
}
