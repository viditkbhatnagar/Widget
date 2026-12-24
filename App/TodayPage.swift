import SwiftUI

/// A plain white group with hairlines, used across the app.
struct Panel<Content: View>: View {
    var title: String?
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let title { Text(title).font(.system(size: 17, weight: .semibold)).foregroundStyle(Palette.ink).padding(.horizontal, 4).accessibilityAddTraits(.isHeader) }
            VStack(spacing: 0) { content }.frame(maxWidth: .infinity).background(Palette.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        }
    }
}
struct Hairline: View { var inset: CGFloat = 56; var body: some View { Rectangle().fill(Palette.line).frame(height: 1).padding(.leading, inset) } }

struct Mark: View {
    let symbol: String; let colour: Color; var size: CGFloat = 32
    var body: some View {
        Image(systemName: symbol).font(.system(size: size * 0.45, weight: .semibold)).foregroundStyle(colour).frame(width: size, height: size)
            .background(colour.opacity(0.13), in: RoundedRectangle(cornerRadius: size * 0.31, style: .continuous)).accessibilityHidden(true)
    }
}
struct Line: View {
    let symbol: String; let colour: Color; let title: String; var note: String?; var value: String?; var valueColour = Palette.ink; var noteColour = Palette.quiet; var valueSize: CGFloat = 16
    var body: some View {
        HStack(spacing: 12) {
            Mark(symbol: symbol, colour: colour)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.system(size: 16, weight: .medium)).foregroundStyle(Palette.ink)
                if let note, !note.isEmpty { Text(note).font(.system(size: 13)).foregroundStyle(noteColour) }
            }
            Spacer(minLength: 8)
            if let value { Text(value).font(.system(size: valueSize, weight: .semibold, design: .rounded)).foregroundStyle(valueColour).monospacedDigit().fixedSize() }
        }
        .padding(.horizontal, 14).padding(.vertical, 11).contentShape(Rectangle()).accessibilityElement(children: .combine)
    }
}
/// Rows with a hairline between each.
struct Rows<Item: Identifiable, Row: View>: View {
    let items: [Item]; var inset: CGFloat = 58
    @ViewBuilder let row: (Item) -> Row
    var body: some View { ForEach(Array(items.enumerated()), id: \.element.id) { i, item in if i > 0 { Hairline(inset: inset) }; row(item) } }
}

struct TodayPage: View {
    @Environment(HubModel.self) private var hub

    var body: some View {
        NavigationStack {
            ScrollView {
                if let s = hub.screen {
                    VStack(spacing: 0) {
                        Hero(screen: s)
                        VStack(spacing: 26) {
                            if s.empty { GetStarted() } else { filled(s) }
                        }
                        .padding(.horizontal, 16).padding(.top, 22).padding(.bottom, 32)
                    }
                }
            }
            .ignoresSafeArea(edges: .top).background(Palette.page).refreshable { await hub.refresh(force: true) }
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Add", systemImage: "plus") { hub.adding = .meal } } }
            .toolbarBackground(.hidden, for: .navigationBar)
        }
    }

    @ViewBuilder private func filled(_ s: HubScreen) -> some View {
        if s.signals.count > 1 {
            Panel(title: "Worth knowing") {
                Rows(items: Array(s.signals.dropFirst())) { signal in
                    HStack(alignment: .top, spacing: 12) {
                        Mark(symbol: Palette.symbol(root: signal.roots.first ?? ""), colour: Palette.area(signal.area))
                        Text(signal.text).font(.system(size: 15.5)).foregroundStyle(Palette.ink).fixedSize(horizontal: false, vertical: true).padding(.top, 5)
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 14).padding(.vertical, 11)
                }
            }
        }
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible())], spacing: 12) {
            ForEach(s.tiles) { tile in
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 8) { Mark(symbol: Palette.symbol(area: tile.area), colour: Palette.area(tile.area), size: 28); Text(tile.label).font(.system(size: 14, weight: .medium)).foregroundStyle(Palette.quiet) }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(tile.value).font(.system(size: 19, weight: .semibold, design: .rounded)).foregroundStyle(Palette.ink)
                        Text(tile.note).font(.system(size: 13)).foregroundStyle(Palette.quiet)
                    }
                    .lineLimit(1).minimumScaleFactor(0.75)
                }
                .padding(14).frame(maxWidth: .infinity, alignment: .leading).background(Palette.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous)).accessibilityElement(children: .combine)
            }
        }
        if !s.replies.isEmpty || !s.tasks.isEmpty || !s.mail.allSatisfy(\.waiting.isEmpty) {
            Panel(title: "To do") {
                Rows(items: s.replies, inset: 52) { r in
                    Tick(title: "Reply to \(r.who)", note: "\(r.app)\(r.when.map { ", \($0.lowercased())" } ?? ""): \(r.text)") { hub.act(["do": "remove", "kind": "reply", "id": r.id]) }
                }
                if !s.replies.isEmpty && !s.tasks.isEmpty { Hairline(inset: 52) }
                Rows(items: s.tasks, inset: 52) { t in
                    if t.isReminder { Line(symbol: "bell.fill", colour: Palette.quiet, title: t.title, note: t.note) } else { Tick(title: t.title, note: nil) { hub.act(["do": "finish", "id": t.id]) } }
                }
                ForEach(s.mail.filter { !$0.waiting.isEmpty }) { box in
                    ForEach(Array(box.waiting.enumerated()), id: \.offset) { _, m in Hairline(); Line(symbol: "envelope.fill", colour: Palette.area("messages"), title: m.who, note: m.subject) }
                }
            }
        }
        if !s.calls.isEmpty || !s.tomorrow.isEmpty || !s.trips.isEmpty { schedule(s) }
        if !s.work.isEmpty { Panel(title: "Work tools") { Rows(items: s.work) { Line(symbol: "briefcase.fill", colour: Palette.area("work"), title: $0.name, note: $0.text) } } }
        if !s.food.meals.isEmpty {
            Panel(title: "Food") {
                Rows(items: s.food.meals) { m in
                    Line(symbol: "fork.knife", colour: Palette.area("food"), title: m.what, note: m.time, value: m.kcal.map { "\($0) kcal" })
                        .contextMenu { Button("Remove", systemImage: "trash", role: .destructive) { hub.act(["do": "remove", "kind": "meal", "id": m.id]) } }
                }
            }
        }
        if s.health.week.contains(where: { $0.steps > 0 }) { StepsCard(health: s.health) }
    }

    private func schedule(_ s: HubScreen) -> some View {
        Panel(title: "Calendar") {
            let days = [("Today", s.calls), ("Tomorrow", s.tomorrow)].filter { !$0.1.isEmpty }
            ForEach(days, id: \.0) { name, calls in
                Text(name).font(.system(size: 13, weight: .medium)).foregroundStyle(Palette.quiet).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 14).padding(.top, 12)
                ForEach(Array(calls.enumerated()), id: \.offset) { _, c in
                    HStack(spacing: 12) {
                        RoundedRectangle(cornerRadius: 2).fill(c.now ? Palette.good : Palette.area("work")).frame(width: 4, height: 34)
                        VStack(alignment: .leading, spacing: 2) { Text(c.title).font(.system(size: 16, weight: .medium)); Text("\(c.time), \(c.calendar)").font(.system(size: 13)).foregroundStyle(Palette.quiet) }.lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .foregroundStyle(Palette.ink).opacity(c.past ? 0.45 : 1).padding(.horizontal, 14).padding(.vertical, 8).accessibilityElement(children: .combine)
                }
            }
            ForEach(s.trips) { t in
                Hairline()
                Line(symbol: t.kind == "train" ? "tram.fill" : "airplane", colour: Palette.area("investments"), title: t.title, note: "\(t.when), PNR \(t.code)")
                    .contextMenu { Button("Remove", systemImage: "trash", role: .destructive) { hub.act(["do": "remove", "kind": "trip", "id": t.id]) } }
            }
            Color.clear.frame(height: 6)
        }
    }
}

private struct Tick: View {
    let title: String; let note: String?; let done: () -> Void
    @State private var ticked = false
    var body: some View {
        Button { withAnimation(.snappy) { ticked = true }; Task { try? await Task.sleep(for: .milliseconds(350)); withAnimation(.snappy) { done() } } } label: {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: ticked ? "checkmark.circle.fill" : "circle").font(.system(size: 23)).foregroundStyle(ticked ? Palette.good : Palette.quiet).contentTransition(.symbolEffect(.replace))
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.system(size: 16, weight: .medium)).foregroundStyle(Palette.ink).strikethrough(ticked)
                    if let note { Text(note).font(.system(size: 13)).foregroundStyle(Palette.quiet).lineLimit(2).multilineTextAlignment(.leading) }
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14).padding(.vertical, 11).contentShape(Rectangle())
        }
        .buttonStyle(.plain).sensoryFeedback(.success, trigger: ticked).accessibilityHint("Ticks it off")
    }
}

private struct Hero: View {
    let screen: HubScreen
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("\(screen.weekday), \(screen.date) \(screen.month)").font(.system(size: 15, weight: .medium)).opacity(0.9)
            Text(screen.headline).font(.system(size: 28, weight: .semibold)).lineSpacing(2).fixedSize(horizontal: false, vertical: true).padding(.top, 8)
            Roots(roots: screen.roots, size: 13).opacity(0.9).padding(.top, 12)
            DayStrip(strip: screen.strip).padding(.top, 26)
        }
        .foregroundStyle(.white).padding(.horizontal, 20).padding(.top, 112).padding(.bottom, 20).frame(maxWidth: .infinity, alignment: .leading)
        .background(alignment: .bottom) { SkyView(now: screen.strip.now).padding(.top, -600) }
    }
}

private struct StepsCard: View {
    let health: HubScreen.Health
    var body: some View {
        Panel(title: "Steps this week") {
            let most = max(health.week.map(\.steps).max() ?? 1, 1)
            HStack(alignment: .bottom, spacing: 10) {
                ForEach(Array(health.week.enumerated()), id: \.offset) { _, d in
                    VStack(spacing: 6) {
                        Capsule().fill(Palette.area("health").opacity(d.today ? 1 : 0.32)).frame(height: max(6, 84 * CGFloat(d.steps) / CGFloat(most)))
                        Text(d.day).font(.system(size: 12, weight: d.today ? .semibold : .regular)).foregroundStyle(d.today ? Palette.ink : Palette.quiet)
                    }
                    .frame(maxWidth: .infinity).accessibilityElement(children: .ignore).accessibilityLabel("\(d.day), \(d.steps) steps")
                }
            }
            .frame(height: 112, alignment: .bottom).padding(16)
        }
    }
}

private struct GetStarted: View {
    @Environment(HubModel.self) private var hub
    var body: some View {
        Panel(title: "Start here") {
            ForEach(Array(Connection.all.prefix(4).enumerated()), id: \.element.id) { i, c in
                if i > 0 { Hairline() }
                Button { hub.connect(c.id) } label: { Line(symbol: c.symbol, colour: c.colour, title: c.name, note: c.brings) }.buttonStyle(.plain)
            }
        }
        Button("See it with a sample day") { Store.isSample = true; hub.load() }.font(.system(size: 16, weight: .medium)).buttonStyle(.bordered).buttonBorderShape(.capsule).controlSize(.large)
    }
}
