import Foundation

/// What brain.js works out for one moment, already in words.
struct HubScreen: Codable, Equatable {
    struct Signal: Codable, Equatable, Identifiable { let id, text, lead: String; let more: String?; let roots: [String]; let area: String }
    struct Tile: Codable, Equatable, Identifiable { let area, label, figure, unit, note: String; var id: String { area } }
    struct Middle: Codable, Equatable { let big, small: String }
    struct Stretch: Codable, Equatable { let from, to: Double }
    struct Strip: Codable, Equatable { let now: Double; let sleep, calls: [Stretch]; let free: Stretch?; let meals, payments, trips: [Double] }
    struct Moment: Codable, Equatable { let from, to: Double; let title, note: String }
    struct Next: Codable, Equatable { let title, time: String }
    struct Call: Codable, Equatable { let title, time, calendar: String; let past, now: Bool }
    struct Trip: Codable, Equatable, Identifiable { let id, kind, title, when, code: String }
    struct Chore: Codable, Equatable, Identifiable { let id, title: String; let note: String?; var isReminder: Bool { id.hasPrefix("reminder-") } }
    struct Reply: Codable, Equatable, Identifiable { let id, who, app, text: String; let auto: Bool; let when: String? }
    struct MailLine: Codable, Equatable { let who, subject: String; let when: String? }
    struct Mailbox: Codable, Equatable, Identifiable { let account: String; let waiting: [MailLine]; var id: String { account } }
    struct Work: Codable, Equatable, Identifiable { let id, name, text: String; let late: Bool }

    struct Bar: Codable, Equatable { let day: String; let amount: Double; let today: Bool; let text: String }
    struct Share: Codable, Equatable, Identifiable { let key, name, amount: String; let share: Double; var id: String { key } }
    struct Payment: Codable, Equatable, Identifiable { let id, merchant, icon, category, note, detail, amount: String; let out, counted: Bool }
    struct PaymentDay: Codable, Equatable, Identifiable { let label, total: String; let payments: [Payment]; var id: String { label } }
    struct Coming: Codable, Equatable, Identifiable { let id, kind, title, amount, when: String; let soon: Bool }
    struct Money: Codable, Equatable {
        let today, week, month, monthName: String
        let compare: String?
        let over: Bool
        let week7: [Bar]
        let categories: [Share]
        let days: [PaymentDay]
        let coming: [Coming]
    }
    struct Holding: Codable, Equatable, Identifiable { let id, name, kind, quantity, value: String; let percent: String?; let up: Bool }
    struct Investments: Codable, Equatable { let value: String; let change, percent: String?; let up: Bool; let gain, day: String?; let each: [Holding] }
    struct Meal: Codable, Equatable, Identifiable { let id, what, time: String; let kcal: Int? }
    struct Food: Codable, Equatable { let kcal, protein, orders: Int; let meals: [Meal] }
    struct Air: Codable, Equatable { let aqi: Int?; let temp: Double?; let place: String }
    struct HealthBar: Codable, Equatable { let day: String; let steps, sleep: Int; let today: Bool }
    struct Health: Codable, Equatable { let steps, usual: Int?; let sleep: String?; let air: Air?; let week: [HealthBar] }
    struct Rule: Codable, Equatable, Identifiable { let id, name: String; let on: Bool }
    struct Settings: Codable, Equatable { let dayStarts, dayEnds: String; let sleepTarget: Int; let showAmounts: Bool; let off, ownAccounts, ownNames, ignoredChats: [String] }
    struct Counts: Codable, Equatable { let payments, holdings, sips, bills: Int }

    let weekday, date, month, updated: String
    let hour: Int
    let headline, lead: String
    let more: String?
    let middle: Middle
    let roots: [String]
    let alert: String?
    let alertRoots: [String]
    let signals: [Signal]
    let tiles: [Tile]
    let strip: Strip
    let moments: [Moment]
    let empty: Bool
    let next: Next?
    let calls, tomorrow: [Call]
    let trips: [Trip]
    let tasks: [Chore]
    let replies: [Reply]
    let mail: [Mailbox]
    let work: [Work]
    let money: Money
    let investments: Investments?
    let food: Food
    let health: Health
    let seen: [String: String?]
    let rules: [Rule]
    let settings: Settings
    let counts: Counts
}
