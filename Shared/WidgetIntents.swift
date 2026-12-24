import AppIntents
import Foundation

/// Ticks something off from the widget.
struct TickIntent: AppIntent {
    static let title: LocalizedStringResource = "Tick Off"
    static let isDiscoverable = false
    @Parameter(title: "Item") var item: String
    @Parameter(title: "Is a reply") var isReply: Bool
    init() {}
    init(_ item: String, isReply: Bool) { self.item = item; self.isReply = isReply }
    func perform() async throws -> some IntentResult {
        Store.act(isReply ? ["do": "remove", "kind": "reply", "id": item] : ["do": "finish", "id": item])
        return .result()
    }
}

/// Opens the app, ready to add something. A small widget can't use links, so its buttons use this.
struct OpenAddIntent: AppIntent {
    static let title: LocalizedStringResource = "Open Add"
    static let isDiscoverable = false
    static let supportedModes: IntentModes = .foreground
    static let asked = Notification.Name("LifeHubAdd")
    @Parameter(title: "Kind") var kind: String
    init() {}
    init(_ kind: String) { self.kind = kind }
    @MainActor func perform() async throws -> some IntentResult {
        Store.defaults.set(kind, forKey: "adding")
        NotificationCenter.default.post(name: Self.asked, object: nil)
        return .result()
    }
}
