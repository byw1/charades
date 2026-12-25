import Foundation

/**
 The deck of the day, worked out exactly as the app does it in
 src/decks/deckOfTheDay.ts: built-in decks sorted by id, no teen decks, a
 seasonal deck only in its season, then a hash of the local date picks one.
 src/decks/widgetDecks.test.ts checks the two agree for every day of two years
 (over decks.json, which spec/generate-widget-decks.js writes from the decks).
 */
struct WidgetDeck: Decodable {
  let id: String
  let emoji: String
  let accentColor: String
  let teen: Bool
  let cardCount: Int
  let names: [String: String]

  /// The deck's name in the phone's language, else English.
  func name(for language: String) -> String {
    names[language] ?? names["en"] ?? ""
  }
}

struct WidgetSeason: Decodable {
  let deckId: String
  let from: [Int]
  let to: [Int]

  func contains(month: Int, day: Int) -> Bool {
    guard from.count == 2, to.count == 2 else { return false }
    let today = month * 100 + day
    let start = from[0] * 100 + from[1]
    let end = to[0] * 100 + to[1]
    return start <= end ? (today >= start && today <= end) : (today >= start || today <= end)
  }
}

struct WidgetDeckList: Decodable {
  let decks: [WidgetDeck]
  let seasons: [WidgetSeason]

  static let shared: WidgetDeckList = {
    guard let url = Bundle.main.url(forResource: "decks", withExtension: "json"),
          let data = try? Data(contentsOf: url),
          let list = try? JSONDecoder().decode(WidgetDeckList.self, from: data) else {
      return WidgetDeckList(decks: [], seasons: [])
    }
    return list
  }()

  /// The deck for the day that `date` falls on, in the phone's time zone.
  func deckOfTheDay(_ date: Date, calendar: Calendar = .current) -> WidgetDeck? {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    guard let year = parts.year, let month = parts.month, let day = parts.day else { return nil }
    let bySeason = Dictionary(seasons.map { ($0.deckId, $0) }, uniquingKeysWith: { first, _ in first })
    let candidates = decks
      .filter { !$0.teen }
      .filter { deck in bySeason[deck.id].map { $0.contains(month: month, day: day) } ?? true }
      .sorted { $0.id < $1.id }
    guard !candidates.isEmpty else { return nil }
    let key = String(format: "deck-of-the-day:%04d-%02d-%02d", year, month, day)
    return candidates[Int(fnv1a(key) % UInt32(candidates.count))]
  }
}

/// FNV-1a over UTF-16 units, as seedFromString in src/game/random.ts.
func fnv1a(_ value: String) -> UInt32 {
  var hash: UInt32 = 0x811c9dc5
  for unit in value.utf16 {
    hash ^= UInt32(unit)
    hash = hash &* 0x01000193
  }
  return hash
}

/// The daily challenge's number: #1 on 1 December 2026, as dailyNumber in src/game/daily.ts.
func dailyNumber(_ date: Date, calendar: Calendar = .current) -> Int {
  let parts = calendar.dateComponents([.year, .month, .day], from: date)
  var utc = Calendar(identifier: .gregorian)
  utc.timeZone = TimeZone(identifier: "UTC")!
  guard let today = utc.date(from: DateComponents(year: parts.year, month: parts.month, day: parts.day)),
        let first = utc.date(from: DateComponents(year: 2026, month: 12, day: 1)) else { return 1 }
  return (utc.dateComponents([.day], from: first, to: today).day ?? 0) + 1
}
