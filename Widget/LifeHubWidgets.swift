import SwiftUI
import WidgetKit

struct HubEntry: TimelineEntry { let date: Date; let screen: HubScreen? }

struct HubProvider: TimelineProvider {
    func placeholder(in context: Context) -> HubEntry { HubEntry(date: .now, screen: nil) }

    func getSnapshot(in context: Context, completion: @escaping (HubEntry) -> Void) { completion(HubEntry(date: .now, screen: Store.timeline().first?.screen)) }

    /// Reads the calendar and Health again, then works out the next hours, so the day moves on by itself.
    func getTimeline(in context: Context, completion: @escaping (Timeline<HubEntry>) -> Void) {
        Task {
            if !Store.isSample { await Refresh.light() }
            let ahead = Store.now.timeIntervalSinceNow // 0, except when taking screenshots
            let entries = Store.timeline().map { HubEntry(date: $0.date.addingTimeInterval(-ahead), screen: $0.screen) }
            completion(Timeline(entries: entries.isEmpty ? [HubEntry(date: .now, screen: nil)] : entries, policy: .after(.now.addingTimeInterval(30 * 60))))
        }
    }
}

private struct HubEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: HubEntry

    var body: some View {
        if let screen = entry.screen { filled(screen) } else {
            Text("Open LifeHub to get started").font(.system(size: 13, weight: .medium)).foregroundStyle(Ink.text).padding().containerBackground(for: .widget) { WidgetGround() }
        }
    }

    @ViewBuilder private func filled(_ screen: HubScreen) -> some View {
        switch family {
        case .systemExtraLargePortrait: FullHubView(screen: screen).containerBackground(for: .widget) { WidgetGround() }
        case .systemLarge: LargeHubView(screen: screen).containerBackground(for: .widget) { WidgetGround() }
        case .systemMedium: MediumHubView(screen: screen).containerBackground(for: .widget) { WidgetGround() }
        case .accessoryInline: Label(screen.next.map { "\($0.title), \($0.time)" } ?? "\(screen.tiles[2].figure) \(screen.tiles[2].unit)", systemImage: "circle.dotted.circle")
        case .accessoryCircular:
            LockDial(screen: screen).containerBackground(for: .widget) { AccessoryWidgetBackground() }
        case .accessoryRectangular:
            Text(screen.lead).font(.system(size: 14, weight: .semibold)).lineLimit(3).minimumScaleFactor(0.8).widgetAccentable()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).containerBackground(.clear, for: .widget)
        default: SmallHubView(screen: screen).containerBackground(for: .widget) { WidgetGround() }
        }
    }
}

struct DayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeHubDay", provider: HubProvider()) { HubEntryView(entry: $0) }
            .configurationDisplayName("Your day").description("What matters now, worked out from your work, money, food and health.")
            .supportedFamilies([.systemExtraLargePortrait, .systemLarge, .systemMedium, .systemSmall, .accessoryRectangular, .accessoryCircular, .accessoryInline])
            .contentMarginsDisabled()
    }
}
struct TodoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeHubTodo", provider: HubProvider()) { entry in
            Group { if let screen = entry.screen { TodoHubView(screen: screen, rows: 3).padding(16) } else { Text("Open LifeHub to get started") } }.containerBackground(for: .widget) { WidgetGround() }
        }
        .configurationDisplayName("To do").description("Replies and tasks. Tick them off right here.").supportedFamilies([.systemMedium, .systemSmall]).contentMarginsDisabled()
    }
}
struct AddWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeHubAdd", provider: HubProvider()) { _ in QuickAddView().containerBackground(for: .widget) { WidgetGround() } }
            .configurationDisplayName("Quick add").description("A meal, cash, a task or a message in one tap.").supportedFamilies([.systemSmall]).contentMarginsDisabled()
    }
}

@main struct LifeHubWidgets: WidgetBundle {
    var body: some Widget { DayWidget(); TodoWidget(); AddWidget() }
}
