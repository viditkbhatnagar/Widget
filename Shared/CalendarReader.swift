import EventKit
import Foundation

/// Reads every calendar account on the iPhone: Google, Office, iCloud and the rest. Never changes them.
enum CalendarReader {
    static let store = EKEventStore()

    static func ask() async -> Bool {
        let events = (try? await store.requestFullAccessToEvents()) ?? false
        _ = try? await store.requestFullAccessToReminders()
        return events
    }
    static var isOn: Bool { EKEventStore.authorizationStatus(for: .event) == .fullAccess }

    struct Account: Identifiable { let id, name: String; let calendars: [(id: String, name: String, on: Bool)] }
    static var hidden: Set<String> {
        get { Set(Store.defaults.stringArray(forKey: "calendarsOff") ?? []) }
        set { Store.defaults.set(Array(newValue), forKey: "calendarsOff") }
    }
    static func accounts() -> [Account] {
        guard isOn else { return [] }
        let off = hidden
        return Dictionary(grouping: store.calendars(for: .event).filter { $0.type != .birthday }) { $0.source.sourceIdentifier }.values.compactMap { list in
            guard let source = list.first?.source else { return nil }
            return Account(id: source.sourceIdentifier, name: source.title, calendars: list.map { ($0.calendarIdentifier, $0.title, !off.contains($0.calendarIdentifier)) }.sorted { $0.name < $1.name })
        }.sorted { $0.name < $1.name }
    }

    static func update() async {
        guard isOn else { return }
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: .now)
        let end = calendar.date(byAdding: .day, value: 8, to: start)!
        let off = hidden
        let wanted = store.calendars(for: .event).filter { !off.contains($0.calendarIdentifier) }
        guard !wanted.isEmpty else { return }
        let events = store.events(matching: store.predicateForEvents(withStart: start, end: end, calendars: wanted))
        let calls: [[String: Any]] = events.filter { event in
            !event.isAllDay && event.status != .canceled && event.endDate.timeIntervalSince(event.startDate) < 9 * 3600
                && event.attendees?.first(where: \.isCurrentUser)?.participantStatus != .declined
        }.map { event in
            ["title": event.title ?? "Busy", "start": event.startDate.milliseconds, "end": event.endDate.milliseconds, "calendar": event.calendar.title,
             "people": (event.attendees ?? []).filter { !$0.isCurrentUser }.map { $0.url.scheme == "mailto" ? $0.url.absoluteString.dropFirst(7).lowercased() : $0.name ?? "" }]
        }
        let birthdays: [[String: Any]] = events.filter { $0.calendar.type == .birthday }.map {
            ["name": ($0.title ?? "").replacing(/['’]s .*$/, with: ""), "day": HealthReader.key($0.startDate)]
        }
        Store.act(["do": "calendar", "calls": calls, "reminders": await reminders(until: calendar.date(byAdding: .day, value: 2, to: start)!), "birthdays": birthdays], reload: false)
    }

    private static func reminders(until end: Date) async -> [[String: Any]] {
        guard EKEventStore.authorizationStatus(for: .reminder) == .fullAccess else { return [] }
        let due = store.predicateForIncompleteReminders(withDueDateStarting: nil, ending: end, calendars: nil)
        return await withCheckedContinuation { done in
            store.fetchReminders(matching: due) { found in
                let list = (found ?? []).compactMap { r -> (String, Date)? in
                    guard let title = r.title, let date = r.dueDateComponents.flatMap({ Calendar.current.date(from: $0) }) else { return nil }
                    return (title, date)
                }
                done.resume(returning: list.sorted { $0.1 > $1.1 }.prefix(12).map { ["title": $0.0, "due": $0.1.milliseconds] })
            }
        }
    }
}
