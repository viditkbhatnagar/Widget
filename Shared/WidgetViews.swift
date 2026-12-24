import AppIntents
import SwiftUI
import WidgetKit

private struct DateLine: View {
    let screen: HubScreen
    var body: some View {
        HStack(spacing: 5) {
            Text("\(String(screen.weekday.prefix(3))) \(screen.date)").fontWeight(.semibold)
            if let air = screen.health.air?.aqi { Text("AQI \(air)").opacity(0.8) }
        }
        .font(.system(size: 12, weight: .medium)).lineLimit(1)
    }
}

private struct GroundTile: View {
    let tile: HubScreen.Tile
    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: Palette.symbol(area: tile.area)).font(.system(size: 12, weight: .semibold)).foregroundStyle(Palette.area(tile.area))
                .frame(width: 26, height: 26).background(Palette.area(tile.area).opacity(0.13), in: RoundedRectangle(cornerRadius: 8)).widgetAccentable()
            VStack(alignment: .leading, spacing: 1) {
                Text(tile.value).font(.system(size: 14, weight: .semibold, design: .rounded)).foregroundStyle(Palette.ink)
                Text(tile.note).font(.system(size: 11)).foregroundStyle(Palette.quiet)
            }
            .lineLimit(1).minimumScaleFactor(0.8)
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine).accessibilityLabel("\(tile.label): \(tile.value), \(tile.note)")
    }
}

enum WidgetLayout { static let largeSky: CGFloat = 0.5, mediumSky: CGFloat = 0.66 }

/// Sky above, ground below, and the day on the line between them.
struct LargeHubView: View {
    let screen: HubScreen
    var body: some View {
        GeometryReader { space in
            VStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    HStack { DateLine(screen: screen); Spacer(); Link(destination: URL(string: "lifehub://add")!) { Image(systemName: "plus").font(.system(size: 13, weight: .bold)).frame(width: 28, height: 28).background(.white.opacity(0.22), in: Circle()) }.accessibilityLabel("Add something") }
                    Text(screen.headline).font(.system(size: 19, weight: .semibold)).lineSpacing(1).lineLimit(4).minimumScaleFactor(0.75).padding(.top, 4)
                    Roots(roots: screen.roots).opacity(0.85).padding(.top, 6)
                    Spacer(minLength: 6)
                    DayStrip(strip: screen.strip)
                }
                .foregroundStyle(.white).padding(.horizontal, 16).padding(.top, 13).padding(.bottom, 9)
                .frame(height: space.size.height * WidgetLayout.largeSky)
                VStack(alignment: .leading, spacing: 0) {
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible())], alignment: .leading, spacing: 11) {
                        ForEach(screen.tiles) { GroundTile(tile: $0) }
                    }
                    Spacer(minLength: 4)
                    if let alert = screen.alert {
                        HStack(alignment: .firstTextBaseline, spacing: 6) {
                            Image(systemName: Palette.symbol(root: screen.alertRoots.first ?? "")).font(.system(size: 10, weight: .semibold)).foregroundStyle(Palette.warn).widgetAccentable()
                            Text(alert).font(.system(size: 11, weight: .medium)).foregroundStyle(Palette.ink).lineLimit(2).minimumScaleFactor(0.85)
                        }
                    }
                }
                .padding(.horizontal, 16).padding(.top, 13).padding(.bottom, 12)
            }
        }
    }
}

struct MediumHubView: View {
    let screen: HubScreen
    private var tiles: [HubScreen.Tile] { ["work", "expenses", "health", "investments"].compactMap { area in screen.tiles.first { $0.area == area } } }
    var body: some View {
        GeometryReader { space in
            VStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    DateLine(screen: screen)
                    Text(screen.headline).font(.system(size: 15.5, weight: .semibold)).lineLimit(3).minimumScaleFactor(0.78).padding(.top, 3)
                    Spacer(minLength: 4)
                    DayStrip(strip: screen.strip, showHours: false)
                }
                .foregroundStyle(.white).padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 9)
                .frame(height: space.size.height * WidgetLayout.mediumSky)
                HStack(spacing: 0) {
                    ForEach(tiles) { tile in
                        VStack(spacing: 3) {
                            Image(systemName: Palette.symbol(area: tile.area)).font(.system(size: 11, weight: .semibold)).foregroundStyle(Palette.area(tile.area)).widgetAccentable()
                            Text(short(tile)).font(.system(size: 12.5, weight: .semibold, design: .rounded)).foregroundStyle(Palette.ink).lineLimit(1).minimumScaleFactor(0.7)
                        }
                        .frame(maxWidth: .infinity).accessibilityElement(children: .ignore).accessibilityLabel("\(tile.label): \(tile.value)")
                    }
                }
                .padding(.horizontal, 10).frame(maxHeight: .infinity)
            }
        }
    }
    private func short(_ tile: HubScreen.Tile) -> String { tile.value.replacing(" today", with: "").replacing(" left", with: "") }
}

struct SmallHubView: View {
    let screen: HubScreen
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            DateLine(screen: screen)
            Text(screen.headline).font(.system(size: 14.5, weight: .semibold)).lineLimit(5).minimumScaleFactor(0.72).padding(.top, 4)
            Spacer(minLength: 4)
            if let next = screen.next {
                Text(next.title).font(.system(size: 11, weight: .semibold)).lineLimit(1)
                Text(next.time).font(.system(size: 11)).opacity(0.85).lineLimit(1).padding(.bottom, 5)
            }
            DayStrip(strip: screen.strip, showHours: false)
        }
        .foregroundStyle(.white).padding(14).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

/// People to answer and things to do, ticked off without opening the app.
struct TodoHubView: View {
    let screen: HubScreen
    var rows = 4
    private struct Line: Identifiable { let id, title, note, symbol: String; let isReply, canTick: Bool }
    private var lines: [Line] {
        screen.replies.map { Line(id: $0.id, title: "Reply to \($0.who)", note: $0.app, symbol: "bubble.left.fill", isReply: true, canTick: true) }
            + screen.tasks.map { Line(id: $0.id, title: $0.title, note: $0.note ?? "", symbol: "circle", isReply: false, canTick: !$0.isReminder) }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack { Text("To do").font(.system(size: 13, weight: .semibold)).foregroundStyle(Palette.accent).widgetAccentable(); Spacer(); Text(lines.isEmpty ? "" : "\(lines.count)").font(.system(size: 13, weight: .semibold, design: .rounded)).foregroundStyle(Palette.quiet) }
            if lines.isEmpty {
                Spacer(); Text("Nothing waiting. Share a message to LifeHub to add one.").font(.system(size: 13)).foregroundStyle(Palette.quiet); Spacer()
            } else {
                ForEach(lines.prefix(rows)) { line in
                    HStack(spacing: 9) {
                        if line.canTick {
                            Button(intent: TickIntent(line.id, isReply: line.isReply)) { Image(systemName: "circle").font(.system(size: 19)).foregroundStyle(Palette.quiet).frame(width: 26, height: 30).contentShape(Rectangle()) }
                                .buttonStyle(.plain).accessibilityLabel("Tick off \(line.title)")
                        } else { Image(systemName: "bell").font(.system(size: 14)).foregroundStyle(Palette.quiet).frame(width: 26, height: 30) }
                        VStack(alignment: .leading, spacing: 0) {
                            Text(line.title).font(.system(size: 13.5, weight: .medium)).foregroundStyle(Palette.ink)
                            if !line.note.isEmpty { Text(line.note).font(.system(size: 11)).foregroundStyle(Palette.quiet) }
                        }
                        .lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .frame(maxHeight: .infinity)
                }
                if lines.count < rows { Spacer(minLength: 0) }
            }
        }
        .padding(15).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct QuickAddView: View {
    private let items = [("Meal", "fork.knife", "food", "meal"), ("Cash", "banknote.fill", "expenses", "cash"), ("Task", "checklist", "work", "task"), ("Message", "text.bubble.fill", "messages", "message")]
    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 9), GridItem(.flexible())], spacing: 9) {
            ForEach(items, id: \.0) { name, symbol, area, path in
                Button(intent: OpenAddIntent(path)) {
                    VStack(spacing: 5) {
                        Image(systemName: symbol).font(.system(size: 19, weight: .semibold)).foregroundStyle(Palette.area(area)).widgetAccentable()
                        Text(name).font(.system(size: 11.5, weight: .medium)).foregroundStyle(Palette.ink)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity).background(Palette.area(area).opacity(0.12), in: RoundedRectangle(cornerRadius: 15))
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Add \(name.lowercased())")
            }
        }
        .padding(13)
    }
}
