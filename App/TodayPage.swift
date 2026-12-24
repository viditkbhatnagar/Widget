import SwiftUI

struct TodayPage: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.scenePhase) private var phase
    @State private var motion = DialMotion()
    @State private var scrub: Double?
    @State private var line = 0
    @Namespace private var zoom

    private var live: Bool { phase == .active && hub.tab == "today" && hub.areas.isEmpty && hub.adding == nil }

    var body: some View {
        @Bindable var hub = hub
        NavigationStack(path: $hub.areas) {
            ScrollView {
                if let s = hub.screen {
                    VStack(spacing: 0) {
                        LiveDial(screen: s, motion: motion, active: live, scrubbed: { part in withAnimation(.snappy(duration: 0.2)) { scrub = part } }) { middle(s) }
                            .padding(.horizontal, 10)
                            .visualEffect { dial, place in
                                let gone = max(0, -place.frame(in: .scrollView).minY)
                                return dial.scaleEffect(1 - gone / 1400, anchor: .bottom).opacity(1 - gone / 420).blur(radius: gone / 60)
                            }
                        Lines(signals: lines(s), line: $line, playing: live && scrub == nil)
                        VStack(spacing: 34) {
                            if s.empty { GetStarted() } else {
                                Figures(tiles: s.tiles, zoom: zoom) { hub.show($0) }
                                TodoPart(screen: s) { motion.celebrate() }
                            }
                        }
                        .padding(.horizontal, 22).padding(.top, 26).padding(.bottom, 40)
                    }
                }
            }
            .scrollIndicators(.hidden).background(PageGround())
            .refreshable { await hub.refresh(force: true) }
            .navigationTitle(hub.screen.map { "\($0.weekday) \($0.date) \($0.month)" } ?? "").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Add", systemImage: "plus") { hub.adding = .meal } } }
            .navigationDestination(for: String.self) { AreaPage(area: $0).navigationTransition(.zoom(sourceID: $0, in: zoom)) }
        }
        .onChange(of: line) { light(nudge: true) }
        .onChange(of: hub.screen?.signals) { line = 0; light(nudge: false) }
        .onChange(of: hub.busy) { _, busy in motion.spin(busy) }
        .onChange(of: hub.done) { motion.celebrate() }
        .onAppear { light(nudge: false) }
    }

    private func lines(_ s: HubScreen) -> [HubScreen.Signal] {
        s.signals.isEmpty ? [.init(id: "quiet", text: s.headline, lead: s.lead, more: s.more, roots: [], area: "work")] : Array(s.signals.prefix(6))
    }

    /// The parts of the dial that the current line comes from stay lit. The rest step back.
    private func light(nudge: Bool) {
        guard let s = hub.screen, lines(s).indices.contains(line) else { return }
        var kinds: Set<DialMotion.Kind> = []
        for root in lines(s)[line].roots {
            switch root {
            case "sleep": kinds.insert(.sleep)
            case "calendar", "work": kinds.formUnion([.call, .free])
            case "food": kinds.insert(.spot)
            case "expenses": kinds.insert(.payment)
            case "trips": kinds.formUnion([.spot, .call])
            case "steps", "weather": kinds.insert(.free)
            default: break
            }
        }
        motion.lit = kinds.isEmpty ? nil : kinds
        if nudge { motion.nudge() }
    }

    @ViewBuilder private func middle(_ s: HubScreen) -> some View {
        let now = scrub.map { part in moment(s, part) } ?? (s.middle.big, s.middle.small)
        VStack(spacing: 5) {
            Text(now.0).font(.figure(scrub == nil ? 35 : 33)).foregroundStyle(Ink.text).contentTransition(.numericText()).monospacedDigit()
            Text(now.1).font(.system(size: 15, weight: .medium)).foregroundStyle(scrub == nil ? Ink.quiet : Ink.nowText)
        }
        .lineLimit(1).minimumScaleFactor(0.5)
    }
    /// The time under the finger, and what is on the dial there.
    private func moment(_ s: HubScreen, _ part: Double) -> (String, String) {
        let clock = clockText(part, step: 5)
        let spot = s.moments.filter { $0.from == $0.to }.min { abs($0.from - part) < abs($1.from - part) }
        if let spot, abs(spot.from - part) < 0.008 { return (clock, spot.note.isEmpty ? spot.title : "\(spot.title), \(spot.note)") }
        if let span = s.moments.first(where: { $0.from != $0.to && $0.from <= part && $0.to >= part }) { return (clock, span.title) }
        return (clock, part > s.strip.now ? "Nothing planned" : "Nothing noted")
    }
}

/// The lines worth knowing, one at a time. They move on by themselves until a finger takes over.
private struct Lines: View {
    let signals: [HubScreen.Signal]
    @Binding var line: Int
    let playing: Bool
    @State private var shown: Int? = 0
    @State private var held = false
    @State private var progress = 0.0
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ScrollView(.horizontal) {
                LazyHStack(alignment: .top, spacing: 0) {
                    ForEach(Array(signals.enumerated()), id: \.offset) { i, s in
                        VStack(alignment: .leading, spacing: 7) {
                            Text(s.lead).font(.system(size: 27, weight: .semibold)).tracking(-0.6).lineSpacing(1).foregroundStyle(Ink.text).lineLimit(3).minimumScaleFactor(0.8)
                            if let more = s.more { Text(more).font(.system(size: 16)).foregroundStyle(Ink.quiet).lineLimit(2) }
                        }
                        .frame(maxHeight: .infinity, alignment: .topLeading).padding(.horizontal, 22).containerRelativeFrame(.horizontal, alignment: .leading)
                        .scrollTransition(axis: .horizontal) { words, phase in words.opacity(1 - abs(phase.value)).blur(radius: abs(phase.value) * 12).offset(x: phase.value * -70) }
                        .accessibilityElement(children: .combine)
                    }
                }
                .scrollTargetLayout()
            }
            .frame(height: signals.first?.roots.isEmpty == true && signals.count == 1 ? 84 : 148).scrollTargetBehavior(.paging).scrollIndicators(.hidden).scrollPosition(id: $shown).onScrollPhaseChange { _, new in if new == .interacting { held = true } }
            if signals.count > 1 || signals.first?.roots.isEmpty == false { HStack(spacing: 11) {
                ForEach(signals.indices.contains(line) ? signals[line].roots : [], id: \.self) { root in
                    Image(systemName: Ink.symbol(root: root)).font(.system(size: 17, weight: .light)).foregroundStyle(Ink.text).transition(.blurReplace).accessibilityHidden(true)
                }
                Spacer()
                if signals.count > 1 {
                    HStack(spacing: 5) {
                        ForEach(signals.indices, id: \.self) { i in
                            Capsule().fill(Ink.quiet.opacity(0.35)).overlay(alignment: .leading) { if i == line { Capsule().fill(Ink.text).frame(width: held || still ? 26 : 26 * progress) } }
                                .frame(width: i == line ? 26 : 7, height: 3).clipShape(Capsule())
                        }
                    }
                    .accessibilityHidden(true)
                }
            }
            .frame(height: 22).padding(.horizontal, 22).animation(.smooth(duration: 0.45), value: line) }
        }
        .arrive(0.5).padding(.top, 8)
        .onChange(of: shown) { _, i in line = i ?? 0 }
        .onChange(of: line) { _, i in if shown != i { shown = i } }
        .task(id: "\(line) \(playing) \(held)") {
            progress = 0
            guard playing, !held, !still, signals.count > 1 else { return }
            if line == 0 { try? await Task.sleep(for: .seconds(1.6)) }
            withAnimation(.linear(duration: 6)) { progress = 1 }
            try? await Task.sleep(for: .seconds(6))
            guard !Task.isCancelled else { return }
            withAnimation(.smooth(duration: 0.8)) { shown = (line + 1) % signals.count }
        }
    }
}

/// Six figures, one for each part of the day. Each opens its own page.
private struct Figures: View {
    let tiles: [HubScreen.Tile]
    let zoom: Namespace.ID
    let open: (String) -> Void
    var body: some View {
        VStack(spacing: 0) {
            Hairline()
            ForEach(0..<3, id: \.self) { row in
                HStack(spacing: 0) {
                    ForEach(0..<2, id: \.self) { column in
                        let i = row * 2 + column
                        if column == 1 { Rectangle().fill(Ink.line).frame(width: 1) }
                        if tiles.indices.contains(i) { cell(tiles[i], i, leading: column == 1) }
                    }
                }
                .fixedSize(horizontal: false, vertical: true)
                Hairline()
            }
        }
    }
    private func cell(_ tile: HubScreen.Tile, _ i: Int, leading: Bool) -> some View {
        Button { open(tile.area) } label: {
            VStack(alignment: .leading, spacing: 3) {
                HStack(alignment: .top) {
                    Rolling(text: tile.figure, delay: 0.75 + Double(i) * 0.06).font(.figure(26)).foregroundStyle(Ink.text)
                    Spacer(minLength: 4)
                    Image(systemName: Ink.symbol(area: tile.area)).font(.system(size: 17, weight: .light)).foregroundStyle(Ink.quiet)
                }
                Text(tile.unit).font(.system(size: 15, weight: .medium)).foregroundStyle(Ink.text)
                Text(tile.note).font(.system(size: 13.5)).foregroundStyle(Ink.quiet)
            }
            .lineLimit(1).minimumScaleFactor(0.65).padding(.vertical, 16).padding(.leading, leading ? 16 : 0).padding(.trailing, leading ? 0 : 16).contentShape(Rectangle())
        }
        .buttonStyle(PressStyle()).matchedTransitionSource(id: tile.area, in: zoom).arrive(0.65 + Double(i) * 0.06)
        .accessibilityElement(children: .ignore).accessibilityLabel("\(tile.label): \(tile.figure) \(tile.unit). \(tile.note)").accessibilityAddTraits(.isButton)
    }
}

private struct TodoPart: View {
    @Environment(HubModel.self) private var hub
    let screen: HubScreen
    let ticked: () -> Void
    var body: some View {
        if !screen.replies.isEmpty || !screen.tasks.isEmpty {
            Part("To do") {
                Rows(items: screen.replies, inset: 40) { WaitingRow(reply: $0, title: "Reply to \($0.who)", ticked: ticked) }
                Rows(items: screen.tasks, inset: 40) { t in
                    if t.isReminder { Line(symbol: "bell", title: t.title, note: t.note) } else { Tick(title: t.title, note: nil) { ticked(); hub.act(["do": "finish", "id": t.id]) } }
                }
            }
            .animation(.smooth(duration: 0.4), value: screen.replies.count + screen.tasks.count).arrive(0.95)
        }
    }
}

private struct GetStarted: View {
    @Environment(HubModel.self) private var hub
    var body: some View {
        VStack(alignment: .leading, spacing: 28) {
            Part("Start here") {
                Rows(items: Array(Connection.day.prefix(4))) { c in
                    Button { hub.connect(c.id) } label: { Line(symbol: c.symbol, title: c.name, note: c.brings, lamp: hub.screen.flatMap { c.state($0) } != nil) }.buttonStyle(.plain)
                }
            }
            MainButton("See it with a sample day") { Store.isSample = true; hub.load() }
        }
    }
}
