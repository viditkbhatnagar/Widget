import BackgroundTasks
import SwiftUI

@main struct LifeHubApp: App {
    @State private var hub = HubModel()
    @Environment(\.scenePhase) private var phase
    static let refresh = "com.viditkbhatnagar.lifehub.refresh"

    var body: some Scene {
        WindowGroup {
            Root().environment(hub).tint(Palette.accent)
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
        try? BGTaskScheduler.shared.submit(request)
    }
}

@MainActor @Observable final class HubModel {
    var screen: HubScreen?
    var tab = "today"
    /// The setup page that is open on the Connect tab.
    var setup: [String] = []
    var adding: AddKind?
    var notice: String?
    private var refreshing = false

    func load() { screen = Store.screen() }

    @discardableResult func act(_ action: [String: Any]) -> String {
        let said = Store.act(action)
        load()
        return said
    }
    func refresh(force: Bool = false) async {
        guard !refreshing, !Store.isSample else { return }
        refreshing = true
        defer { refreshing = false }
        await PlaceFinder.shared.update()
        await Refresh.everything(force: force)
        load()
    }
    func connect(_ id: String) { tab = "connect"; setup = [id] }

    func openAskedFor() {
        guard let kind = Store.defaults.string(forKey: "adding") else { return }
        Store.defaults.removeObject(forKey: "adding")
        adding = AddKind(rawValue: kind)
    }
    func open(_ url: URL) {
        if url.isFileURL { importHoldings(url); return }
        guard url.scheme == "lifehub" else { return }
        if url.host() == "add" { adding = AddKind(rawValue: url.lastPathComponent) ?? .meal }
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
            Tab("Today", systemImage: "sun.horizon.fill", value: "today") { TodayPage() }
            Tab("Money", systemImage: "indianrupeesign.circle.fill", value: "money") { MoneyPage() }
            Tab("Connect", systemImage: "point.3.connected.trianglepath.dotted", value: "connect") { ConnectPage() }
        }
        .sheet(item: $hub.adding) { AddSheet(kind: $0) }
        .alert(hub.notice ?? "", isPresented: Binding(get: { hub.notice != nil }, set: { if !$0 { hub.notice = nil } })) { Button("OK") {} }
        #if DEBUG
        .onAppear {
            let shot = (ProcessInfo.processInfo.environment["LIFEHUB_SHOT"] ?? "").split(separator: "/").map(String.init)
            if let page = shot.first { if page == "add" { hub.adding = AddKind(rawValue: shot.last ?? "") } else { hub.tab = page; hub.setup = Array(shot.dropFirst()) } }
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
                VStack(spacing: 16) {
                    LargeHubView(screen: s).frame(width: 364, height: 382).background { parts(s, WidgetLayout.largeSky) }.tile()
                    MediumHubView(screen: s).frame(width: 364, height: 170).background { parts(s, WidgetLayout.mediumSky) }.tile()
                    HStack(spacing: 24) { SmallHubView(screen: s).frame(width: 170, height: 170).background(SkyView(now: s.strip.now)).tile(); QuickAddView().frame(width: 170, height: 170).background(Palette.card).tile() }
                    TodoHubView(screen: s, rows: 3).frame(width: 364, height: 170).background(Palette.card).tile()
                }
                .padding(.vertical, 12).frame(maxWidth: .infinity)
            }
            .background(Color.pair(0xB9C3D4, 0x2B3140))
        }
    }
    private func parts(_ s: HubScreen, _ part: CGFloat) -> some View { GeometryReader { g in VStack(spacing: 0) { SkyView(now: s.strip.now).frame(height: g.size.height * part); Palette.card } } }
}
private extension View { func tile() -> some View { clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous)) } }
#endif
