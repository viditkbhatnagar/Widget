import Foundation
import WidgetKit

/// The hub: one file, on this phone, shared by the app, its widgets and its shortcuts.
enum Store {
    static let group = "group.com.viditkbhatnagar.lifehub"
    static let defaults = UserDefaults(suiteName: group) ?? .standard
    private static let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) ?? .documentsDirectory
    private static var file: URL { folder.appending(path: "hub.json") }
    private static var zone: String { TimeZone.current.identifier }

    /// Shows an invented day instead of the real one.
    static var isSample: Bool {
        get { defaults.bool(forKey: "sample") || ProcessInfo.processInfo.environment["LIFEHUB_SAMPLE"] != nil }
        set { defaults.set(newValue, forKey: "sample"); reloadWidgets() }
    }
    /// The present moment, or a chosen time of day when taking screenshots.
    static var now: Date {
        #if DEBUG
        let time = (ProcessInfo.processInfo.environment["LIFEHUB_TIME"] ?? "").split(separator: ":").compactMap { Int($0) }
        if time.count == 2 { return Calendar.current.date(bySettingHour: time[0], minute: time[1], second: 0, of: .now) ?? .now }
        #endif
        return .now
    }
    static func reloadWidgets() { WidgetCenter.shared.reloadAllTimelines() }

    private static func saved() -> String { (try? String(contentsOf: file, encoding: .utf8)) ?? "" }
    private static func hub(at date: Date) -> String { isSample ? Brain.shared.call("sample", [date.milliseconds, zone]) ?? "" : saved() }

    /// Everything, for the app.
    static func screen(at date: Date = Store.now) -> HubScreen? {
        guard let text = Brain.shared.call("screen", [hub(at: date), date.milliseconds, zone]) else { return nil }
        return try? JSONDecoder().decode(HubScreen.self, from: Data(text.utf8))
    }
    /// Several moments without the long lists, for a widget.
    static func brief(at dates: [Date]) -> [HubScreen] {
        let times = "[\(dates.map { String(Int64($0.milliseconds)) }.joined(separator: ","))]"
        guard let text = Brain.shared.call("screens", [hub(at: dates.first ?? .now), times, zone]) else { return [] }
        return (try? JSONDecoder().decode([HubScreen].self, from: Data(text.utf8))) ?? []
    }

    private struct Answer: Decodable { let hub: String?; let said: String }

    /// Reads, changes and saves in one step. The lock keeps the app, a widget and a shortcut from overwriting each other.
    private static func change(_ name: String, _ arguments: [Any], reload: Bool) -> String {
        let lock = open(folder.appending(path: "hub.lock").path, O_CREAT | O_RDWR, 0o600)
        flock(lock, LOCK_EX)
        defer { flock(lock, LOCK_UN); close(lock) }
        guard let text = Brain.shared.call(name, [saved()] + arguments),
              let answer = try? JSONDecoder().decode(Answer.self, from: Data(text.utf8)) else { return "That didn’t work. Try again." }
        if let hub = answer.hub {
            // Readable after the first unlock, so a bank message can be added while the phone is locked.
            try? Data(hub.utf8).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            if reload { reloadWidgets() }
        }
        return answer.said
    }

    @discardableResult static func read(message: String) -> String { change("message", [message, Date.now.milliseconds, zone], reload: true) }
    @discardableResult static func read(notification app: String, title: String, subtitle: String, text: String) -> String {
        change("notification", [json(["app": app, "title": title, "subtitle": subtitle, "text": text]), Date.now.milliseconds, zone], reload: true)
    }
    @discardableResult static func prices(_ kind: String, file: String) -> String { change("prices", [kind, file, Date.now.milliseconds, zone], reload: false) }
    @discardableResult static func act(_ action: [String: Any], reload: Bool = true) -> String {
        change("action", [json(action), Date.now.milliseconds, zone], reload: reload)
    }
    private static func json(_ value: [String: Any]) -> String {
        (try? JSONSerialization.data(withJSONObject: value)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
    }

    struct Wanted: Decodable { let funds: Bool; let stocks: Bool; let missing: Int; let pricesAt: Double }
    static func wanted() -> Wanted? { Brain.shared.call("wanted", [saved()]).flatMap { try? JSONDecoder().decode(Wanted.self, from: Data($0.utf8)) } }

    static func export() -> URL {
        let copy = URL.temporaryDirectory.appending(path: "LifeHub data.json")
        try? Data(saved().utf8).write(to: copy)
        return copy
    }
    static func deleteEverything() {
        try? FileManager.default.removeItem(at: file)
        reloadWidgets()
    }
}
