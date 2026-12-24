import BackgroundTasks
import SwiftUI

@main struct LifeHubApp: App {
    @State private var hub = HubModel()
    @Environment(\.scenePhase) private var phase
    static let refresh = "com.viditkbhatnagar.lifehub.refresh"

    var body: some Scene {
        WindowGroup {
            Root().environment(hub).tint(Ink.text)
                .onOpenURL { hub.open($0) }
                .onReceive(NotificationCenter.default.publisher(for: OpenAddIntent.asked)) { _ in hub.openAskedFor() }
                .onChange(of: phase, initial: true) { _, now in
                    if now == .active { hub.load(); hub.openAskedFor(); Task { await hub.refresh() } }
                    if now == .background { Self.schedule() }
                }
        }
        .backgroundTask(.appRefresh(Self.refresh)) {
            await Self.schedule()
            await Refresh.everything()
        }
    }
    static func schedule() {
        let request = BGAppRefreshTaskRequest(identifier: refresh)
        request.earliestBeginDate = .now.addingTimeInterval(30 * 60)
        Task { try? await BGTaskScheduler.shared.submitTaskRequest(request) }
    }
}

@MainActor @Observable final class HubModel {
    var screen: HubScreen?
    var tab = "today"
    /// The setup page that is open on the Connect tab.
    var setup: [String] = []
    var adding: AddKind?
    /// The part of the day that is open on the Today tab.
    var areas: [String] = []
    var notice: String?
    /// True while things are being read again. The dial shows it.
    private(set) var busy = false
    /// Goes up each time something is added, so the dial can mark it.
    var done = 0

    func load() { screen = Store.screen() }

    @discardableResult func act(_ action: [String: Any]) -> String {
        let said = Store.act(action)
        load()
        return said
    }
    func refresh(force: Bool = false) async {
        guard !busy, !Store.isSample else { return }
        busy = true
        defer { busy = false }
        await PlaceFinder.shared.update()
        await Refresh.everything(force: force)
        load()
    }
    func connect(_ id: String) { tab = "connect"; setup = [id] }
    func show(_ area: String) { if ["expenses", "investments"].contains(area) { tab = "money" } else { tab = "today"; areas = [area] } }

    func openAskedFor() {
        guard let kind = Store.defaults.string(forKey: "adding") else { return }
        Store.defaults.removeObject(forKey: "adding")
        adding = AddKind(rawValue: kind)
    }
    func open(_ url: URL) {
        if url.isFileURL { importHoldings(url); return }
        guard url.scheme == "lifehub" else { return }
        if url.host() == "add" { adding = AddKind(rawValue: url.lastPathComponent) ?? .meal }
        if url.host() == "area" { show(url.lastPathComponent) }
    }
    func importHoldings(_ url: URL) {
        let allowed = url.startAccessingSecurityScopedResource()
        defer { if allowed { url.stopAccessingSecurityScopedResource() } }
        guard let data = try? JSONEncoder().encode(Spreadsheet.open(url)), let text = String(data: data, encoding: .utf8), let found = Brain.shared.call("holdings", [text]),
              let list = try? JSONSerialization.jsonObject(with: Data(found.utf8)) as? [Any], !list.isEmpty else {
            notice = "There are no holdings in that file. Use the XLSX file from Zerodha’s Holdings page."
            return
        }
        notice = act(["do": "holdings", "holdings": list])
        tab = "money"
        Task { await PriceReader.update(force: true); load(); Store.reloadWidgets() }
    }
}

struct Root: View {
    @Environment(HubModel.self) private var hub
    var body: some View {
        #if DEBUG
        if ProcessInfo.processInfo.environment["LIFEHUB_SHOT"] == "widgets" { Gallery() } else { tabs }
        #else
        tabs
        #endif
    }
    private var tabs: some View {
        @Bindable var hub = hub
        return TabView(selection: $hub.tab) {
            Tab("Today", systemImage: "circle.dotted.circle", value: "today") { TodayPage() }
            Tab("Money", systemImage: "indianrupeesign", value: "money") { MoneyPage() }
            Tab("Connect", systemImage: "switch.2", value: "connect") { ConnectPage() }
        }
        .sheet(item: $hub.adding) { AddSheet(kind: $0) }
        .alert(hub.notice ?? "", isPresented: Binding(get: { hub.notice != nil }, set: { if !$0 { hub.notice = nil } })) { Button("OK") {} }
        #if DEBUG
        .onAppear {
            // The widgets show the same moment
            Store.defaults.set(ProcessInfo.processInfo.environment["LIFEHUB_TIME"], forKey: "time"); Store.reloadWidgets()
            let shot = (ProcessInfo.processInfo.environment["LIFEHUB_SHOT"] ?? "").split(separator: "/").map(String.init)
            if let page = shot.first { if page == "add" { hub.adding = AddKind(rawValue: shot.last ?? "") } else if page == "today", shot.count > 1 { hub.show(shot[1]) } else { hub.tab = page; hub.setup = Array(shot.dropFirst()) } }
        }
        #endif
    }
}

#if DEBUG
/// Each widget at its real size, for checking the layout.
struct Gallery: View {
    var body: some View {
        if let s = Store.screen() {
            ScrollView {
                VStack(spacing: 18) {
                    if ProcessInfo.processInfo.environment["LIFEHUB_FULL"] == "1" { FullHubView(screen: s).tile(364, 594) }
                    LargeHubView(screen: s).tile(364, 382)
                    MediumHubView(screen: s).tile(364, 170)
                    HStack(spacing: 24) { SmallHubView(screen: s).tile(170, 170); QuickAddView().tile(170, 170) }
                    TodoHubView(screen: s, rows: 3).padding(16).tile(364, 170)
                }
                .padding(.vertical, 12).frame(maxWidth: .infinity)
            }
            .background(LinearGradient(colors: [.pair(0xC9D3DF, 0x3A4453), .pair(0x9FB0C3, 0x1B212B)], startPoint: .top, endPoint: .bottom))
        }
    }
}
private extension View { func tile(_ w: CGFloat, _ h: CGFloat) -> some View { frame(width: w, height: h).background { WidgetGround() }.clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous)) } }
#endif
