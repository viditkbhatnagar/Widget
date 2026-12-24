import SwiftUI
import WidgetKit

struct HubEntry: TimelineEntry { let date: Date; let screen: HubScreen? }

struct HubProvider: TimelineProvider {
    func placeholder(in context: Context) -> HubEntry { HubEntry(date: .now, screen: nil) }

    func getSnapshot(in context: Context, completion: @escaping (HubEntry) -> Void) { completion(HubEntry(date: .now, screen: Store.brief(at: [.now]).first)) }

    /// Reads the calendar and Health again, then works out the next hours in steps, so the line moves by itself.
    func getTimeline(in context: Context, completion: @escaping (Timeline<HubEntry>) -> Void) {
        Task {
            if !Store.isSample { await Refresh.light() }
            let times = (0..<9).map { Date.now.addingTimeInterval(Double($0) * 15 * 60) }
            let screens = Store.brief(at: times)
            let entries = zip(times, screens).map { HubEntry(date: $0, screen: $1) }
            completion(Timeline(entries: entries.isEmpty ? [HubEntry(date: .now, screen: nil)] : entries, policy: .after(.now.addingTimeInterval(30 * 60))))
        }
    }
}

private struct HubEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: HubEntry

    var body: some View {
        if let screen = entry.screen { filled(screen) } else {
            Text("Open LifeHub to get started").font(.system(size: 13, weight: .medium)).foregroundStyle(.white).padding().containerBackground(for: .widget) { SkyView(now: 0.4) }
        }
    }

    @ViewBuilder private func filled(_ screen: HubScreen) -> some View {
        switch family {
        case .systemLarge: LargeHubView(screen: screen).containerBackground(for: .widget) { ground(screen, WidgetLayout.largeSky) }
        case .systemMedium: MediumHubView(screen: screen).containerBackground(for: .widget) { ground(screen, WidgetLayout.mediumSky) }
        case .accessoryInline: Label(screen.next.map { "\($0.title), \($0.time)" } ?? screen.tiles[2].value, systemImage: "sun.horizon.fill")
        case .accessoryCircular:
            Gauge(value: screen.strip.now) { Image(systemName: "calendar") } currentValueLabel: { Text("\(screen.calls.filter { !$0.past }.count)").font(.system(size: 20, weight: .bold, design: .rounded)) }
                .gaugeStyle(.accessoryCircular).containerBackground(.clear, for: .widget).accessibilityLabel(screen.tiles[0].value)
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Text(screen.headline).font(.system(size: 13, weight: .semibold)).lineLimit(3).minimumScaleFactor(0.85).widgetAccentable()
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).containerBackground(.clear, for: .widget)
        default: SmallHubView(screen: screen).containerBackground(for: .widget) { SkyView(now: screen.strip.now) }
        }
    }
    private func ground(_ screen: HubScreen, _ part: CGFloat) -> some View {
        GeometryReader { space in
            VStack(spacing: 0) { SkyView(now: screen.strip.now).frame(height: space.size.height * part); Palette.card }
        }
    }
}

struct DayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeHubDay", provider: HubProvider()) { HubEntryView(entry: $0) }
            .configurationDisplayName("Your day").description("What matters now, worked out from your work, money, food and health.")
            .supportedFamilies([.systemLarge, .systemMedium, .systemSmall, .accessoryRectangular, .accessoryCircular, .accessoryInline])
            .contentMarginsDisabled()
    }
}
struct TodoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeHubTodo", provider: HubProvider()) { entry in
            Group { if let screen = entry.screen { TodoHubView(screen: screen, rows: 3) } else { Text("Open LifeHub to get started") } }.containerBackground(for: .widget) { Palette.card }
        }
        .configurationDisplayName("To do").description("Replies and tasks. Tick them off right here.").supportedFamilies([.systemMedium, .systemSmall]).contentMarginsDisabled()
    }
}
struct AddWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeHubAdd", provider: HubProvider()) { _ in QuickAddView().containerBackground(for: .widget) { Palette.card } }
            .configurationDisplayName("Quick add").description("A meal, cash, a task or a message in one tap.").supportedFamilies([.systemSmall]).contentMarginsDisabled()
    }
}

@main struct LifeHubWidgets: WidgetBundle {
    var body: some Widget { DayWidget(); TodoWidget(); AddWidget() }
}
