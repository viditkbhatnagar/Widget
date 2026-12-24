import Foundation
import WidgetKit

/// The hub: one file, on this phone, shared by the app, its widgets and its shortcuts.
enum Store {
    static let group = "group.com.viditkbhatnagar.lifehub"
    static let defaults = UserDefaults(suiteName: group) ?? .standard
    private static let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) ?? .documentsDirectory
    private static var file: URL { folder.appending(path: "hub.json") }
    /// Payments, meals and health from more than two months ago, one per line. Only an export reads it.
    private static var history: URL { folder.appending(path: "history.jsonl") }
    private static var zone: String { TimeZone.current.identifier }

    /// Shows an invented day instead of the real one.
    static var isSample: Bool {
        get { defaults.bool(forKey: "sample") || ProcessInfo.processInfo.environment["LIFEHUB_SAMPLE"] != nil }
        set { defaults.set(newValue, forKey: "sample"); reloadWidgets() }
    }
    /// The present moment, or a chosen time of day when taking screenshots.
    static var now: Date {
        #if DEBUG
        let time = (ProcessInfo.processInfo.environment["LIFEHUB_TIME"] ?? defaults.string(forKey: "time") ?? "").split(separator: ":").compactMap { Int($0) }
        if time.count == 2 { return Calendar.current.date(bySettingHour: time[0], minute: time[1], second: 0, of: .now) ?? .now }
        #endif
        return .now
    }
    static func reloadWidgets() { WidgetCenter.shared.reloadAllTimelines() }

    /// Empty only when there is nothing yet. A file that is there but can't be read, on a phone not unlocked since it started, is an error, so it's never written over.
    private static func saved() throws -> String { FileManager.default.fileExists(atPath: file.path) ? try String(contentsOf: file, encoding: .utf8) : "" }
    private static func hub(at date: Date) -> String { isSample ? Brain.shared.call("sample", [date.milliseconds, zone]) ?? "" : (try? saved()) ?? "" }

    /// Everything, for the app.
    static func screen(at date: Date = Store.now) -> HubScreen? {
        guard let text = Brain.shared.call("screen", [hub(at: date), date.milliseconds, zone]) else { return nil }
        return try? JSONDecoder().decode(HubScreen.self, from: Data(text.utf8))
    }
    struct Moment: Decodable { let at: Double; let screen: HubScreen; var date: Date { Date(timeIntervalSince1970: at / 1000) } }
    /// The next hours, moment by moment and without the long lists, for a widget.
    /// iOS asks for every widget at about the same time, so they share one answer.
    static func timeline(from date: Date = Store.now) -> [Moment] {
        sharing.withLock {
            let changed = (try? FileManager.default.attributesOfItem(atPath: file.path))?[.modificationDate] as? Date
            if let shared, shared.changed == changed, shared.sample == isSample, abs(date.timeIntervalSince(shared.made)) < 45 { return shared.moments }
            guard let text = Brain.shared.call("timeline", [hub(at: date), date.milliseconds, zone]) else { return [] }
            let moments = (try? JSONDecoder().decode([Moment].self, from: Data(text.utf8))) ?? []
            shared = (changed, isSample, date, moments)
            return moments
        }
    }
    private static let sharing = NSLock()
    nonisolated(unsafe) private static var shared: (changed: Date?, sample: Bool, made: Date, moments: [Moment])?

    private struct Answer: Decodable { let hub, old: String?; let said: String; let quiet: Bool }

    /// Reads, changes and saves in one step. The lock keeps the app, a widget and a shortcut from overwriting each other.
    private static func change(_ name: String, _ arguments: [Any], reload: Bool) -> String {
        let lock = open(folder.appending(path: "hub.lock").path, O_CREAT | O_RDWR, 0o600)
        flock(lock, LOCK_EX)
        defer { flock(lock, LOCK_UN); close(lock) }
        guard let before = try? saved() else { return "Unlock your iPhone, then try again." }
        guard let text = Brain.shared.call(name, [before] + arguments),
              let answer = try? JSONDecoder().decode(Answer.self, from: Data(text.utf8)) else { return "That didn’t work. Try again." }
        if let hub = answer.hub {
            // Old rows leave the hub only once they are safely in the history.
            if let old = answer.old, !append(old) { return answer.said }
            // Readable after the first unlock, so a bank message can be added while the phone is locked.
            try? Data(hub.utf8).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            if reload, !answer.quiet { reloadWidgets() }
        }
        return answer.said
    }

    /// A message shared by hand has no sender.
    @discardableResult static func read(message: String, from sender: String? = nil) -> String { change("message", [message, sender ?? NSNull(), Date.now.milliseconds, zone], reload: true) }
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

    static func knows(meal: String) -> Bool { Brain.shared.call("knowsMeal", [meal]) == "true" }

    struct Wanted: Decodable { let funds: Bool; let stocks: Bool; let missing: Int; let pricesAt: Double }
    static func wanted() -> Wanted? { Brain.shared.call("wanted", [(try? saved()) ?? ""]).flatMap { try? JSONDecoder().decode(Wanted.self, from: Data($0.utf8)) } }

    private static func append(_ lines: String) -> Bool {
        if !FileManager.default.fileExists(atPath: history.path) { FileManager.default.createFile(atPath: history.path, contents: nil, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]) }
        guard let handle = try? FileHandle(forWritingTo: history) else { return false }
        defer { try? handle.close() }
        return (try? handle.seekToEnd()) != nil && (try? handle.write(contentsOf: Data(lines.utf8))) != nil
    }

    /// Everything in one file: the last two months, and what came before.
    static func export() -> URL {
        let copy = URL.temporaryDirectory.appending(path: "LifeHub data.json"), recent = (try? saved()) ?? ""
        let earlier = ((try? String(contentsOf: history, encoding: .utf8)) ?? "").split(separator: "\n").joined(separator: ",\n")
        try? Data("{\"recent\":\(recent.isEmpty ? "{}" : recent),\n\"earlier\":[\(earlier)]}".utf8).write(to: copy)
        return copy
    }
    static func deleteEverything() {
        for url in [file, history] { try? FileManager.default.removeItem(at: url) }
        reloadWidgets()
    }
}
