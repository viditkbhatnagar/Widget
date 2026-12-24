import AppIntents
import SwiftUI
import WidgetKit

/// The backdrop behind every widget: nearly black, or nearly white.
struct WidgetGround: View {
    var body: some View { LinearGradient(colors: [.pair(0xFBFBFC, 0x17191C), .pair(0xE9EBEE, 0x090A0B)], startPoint: .top, endPoint: .bottom) }
}

private struct DateLine: View {
    let screen: HubScreen
    var body: some View { Text("\(String(screen.weekday.prefix(3))) \(screen.date)").font(.system(size: 12, weight: .semibold)).foregroundStyle(QuietInk()) }
}

/// A figure that opens its own page in the app.
private struct FigureLink: View {
    let tile: HubScreen.Tile, size: CGFloat
    var body: some View { Link(destination: URL(string: "lifehub://area/\(tile.area)")!) { FigureView(tile: tile, size: size) } }
}

/// The dial by itself.
struct SmallHubView: View {
    let screen: HubScreen
    var body: some View {
        GeometryReader { g in
            let size = min(g.size.width, g.size.height) - 14
            DialView(strip: screen.strip, small: true) { DialMiddle(middle: screen.middle, size: size) }.frame(width: size, height: size).position(x: g.size.width / 2, y: g.size.height / 2)
        }
    }
}

struct MediumHubView: View {
    let screen: HubScreen
    var body: some View {
        GeometryReader { g in
            let size = g.size.height - 22
            HStack(spacing: 14) {
                DialView(strip: screen.strip, small: true) { DialMiddle(middle: screen.middle, size: size) }.frame(width: size, height: size)
                VStack(alignment: .leading, spacing: 0) {
                    DateLine(screen: screen)
                    Text(screen.lead).font(.system(size: 17, weight: .semibold)).tracking(-0.2).foregroundStyle(Ink.text).lineLimit(4).minimumScaleFactor(0.78).padding(.top, 5)
                    Spacer(minLength: 6)
                    HStack(spacing: 10) { ForEach([1, 2], id: \.self) { FigureLink(tile: screen.tiles[$0], size: 14) } }
                }
                .padding(.vertical, 5)
            }
            .padding(.leading, 11).padding(.trailing, 16).padding(.vertical, 11)
        }
    }
}

struct LargeHubView: View {
    let screen: HubScreen
    var body: some View {
        GeometryReader { g in
            let size = g.size.height * 0.535
            VStack(alignment: .leading, spacing: 0) {
                DialView(strip: screen.strip) { DialMiddle(middle: screen.middle, size: size) }.frame(width: size, height: size).frame(maxWidth: .infinity)
                    .overlay(alignment: .topLeading) { DateLine(screen: screen).padding(.top, 3) }
                    .overlay(alignment: .topTrailing) {
                        Link(destination: URL(string: "lifehub://add")!) { Image(systemName: "plus").font(.system(size: 15, weight: .medium)).foregroundStyle(QuietInk()).frame(width: 30, height: 30, alignment: .topTrailing) }.accessibilityLabel("Add something")
                    }
                Text(screen.lead).font(.system(size: 18, weight: .semibold)).tracking(-0.25).foregroundStyle(Ink.text).lineLimit(2).minimumScaleFactor(0.8).padding(.top, 11)
                Spacer(minLength: 8)
                VStack(spacing: 11) {
                    HStack(spacing: 10) { ForEach(screen.tiles.prefix(3)) { FigureLink(tile: $0, size: 15.5) } }
                    HStack(spacing: 10) { ForEach(screen.tiles.suffix(3)) { FigureLink(tile: $0, size: 15.5) } }
                }
            }
            .padding(.horizontal, 18).padding(.top, 14).padding(.bottom, 16)
        }
    }
}

/// The largest size: the dial, the line, another worth knowing, all six figures and what there is to do.
struct FullHubView: View {
    let screen: HubScreen
    private var busy: Bool { !screen.replies.isEmpty || !screen.tasks.isEmpty }
    var body: some View {
        GeometryReader { g in
            let size = g.size.height * 0.395
            VStack(alignment: .leading, spacing: 0) {
                DialView(strip: screen.strip) { DialMiddle(middle: screen.middle, size: size) }.frame(width: size, height: size).frame(maxWidth: .infinity)
                    .overlay(alignment: .topLeading) { DateLine(screen: screen).padding(.top, 3) }
                    .overlay(alignment: .topTrailing) {
                        Link(destination: URL(string: "lifehub://add")!) { Image(systemName: "plus").font(.system(size: 16, weight: .medium)).foregroundStyle(QuietInk()).frame(width: 32, height: 32, alignment: .topTrailing) }.accessibilityLabel("Add something")
                    }
                Text(screen.lead).font(.system(size: 20, weight: .semibold)).tracking(-0.3).foregroundStyle(Ink.text).lineLimit(2).minimumScaleFactor(0.85).fixedSize(horizontal: false, vertical: true).padding(.top, 12)
                ForEach(screen.signals.dropFirst().prefix(busy ? 1 : 3)) { s in
                    HStack(alignment: .firstTextBaseline, spacing: 9) {
                        Image(systemName: Ink.symbol(root: s.roots.first ?? "")).font(.system(size: 13, weight: .light)).foregroundStyle(QuietInk()).frame(width: 18)
                        Text(s.lead).font(.system(size: 14, weight: .medium)).foregroundStyle(Ink.text).lineLimit(2).minimumScaleFactor(0.9)
                    }
                    .padding(.top, 8)
                }
                Spacer(minLength: 8)
                VStack(spacing: 12) {
                    HStack(spacing: 10) { ForEach(screen.tiles.prefix(3)) { FigureLink(tile: $0, size: 16) } }
                    HStack(spacing: 10) { ForEach(screen.tiles.suffix(3)) { FigureLink(tile: $0, size: 16) } }
                }
                if busy {
                    Rectangle().fill(Ink.line).frame(height: 1).padding(.top, 13).padding(.bottom, 5)
                    TodoHubView(screen: screen, rows: 2, title: false).frame(height: 80)
                }
            }
            .padding(.horizontal, 20).padding(.top, 15).padding(.bottom, busy ? 9 : 19)
        }
    }
}

/// The dial on the Lock Screen: the same ring, drawn in one colour.
struct LockDial: View {
    let screen: HubScreen
    private var middle: [String] { screen.middle.big.split(separator: " ").map(String.init) }
    var body: some View {
        ZStack {
            Canvas { context, size in
                let width = min(size.width, size.height) * 0.1, r = (min(size.width, size.height) - width) / 2 - 1.5, c = CGPoint(x: size.width / 2, y: size.height / 2)
                func arc(_ from: Double, _ to: Double, _ light: Double, _ share: Double = 1) {
                    context.stroke(Path { $0.addArc(center: c, radius: r, startAngle: DialShape.angle(from), endAngle: DialShape.angle(to), clockwise: false) }, with: .color(.white.opacity(light)), style: StrokeStyle(lineWidth: width * share, lineCap: .butt))
                }
                arc(0, 1, 0.2)
                for s in screen.strip.sleep { arc(s.from, s.to, 0.42) }
                for call in screen.strip.calls { arc(call.from, max(call.to, call.from + 0.02), call.to <= screen.strip.now ? 0.5 : 1) }
                let a = DialShape.angle(screen.strip.now).radians
                func point(_ far: Double) -> CGPoint { CGPoint(x: c.x + cos(a) * far, y: c.y + sin(a) * far) }
                let hand = Path { $0.move(to: point(r - width * 1.35)); $0.addLine(to: point(r + width * 0.5)) }
                // A gap around the hand keeps it clear of whatever it passes over
                context.blendMode = .clear
                context.stroke(hand, with: .color(.black), style: StrokeStyle(lineWidth: width * 1.35, lineCap: .round))
                context.blendMode = .normal
                context.stroke(hand, with: .color(.white), style: StrokeStyle(lineWidth: width * 0.52, lineCap: .round))
            }
            .widgetAccentable()
            VStack(spacing: -1.5) {
                Text(middle.first ?? "").font(.figure((middle.first?.count ?? 0) > 2 ? 13 : 20, .bold))
                Text(middle.count > 1 ? middle[1] : String(screen.middle.small.prefix(3))).font(.system(size: 10, weight: .semibold))
            }
            .lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal, 11)
        }
        .accessibilityElement(children: .ignore).accessibilityLabel("\(screen.middle.small), \(screen.middle.big)")
    }
}

/// People to answer and things to do, ticked off without opening the app.
struct TodoHubView: View {
    let screen: HubScreen
    var rows = 3
    var title = true
    private struct Line: Identifiable { let id, title, note: String; let isReply, canTick: Bool }
    private var lines: [Line] {
        screen.replies.map { Line(id: $0.id, title: "Reply to \($0.who)", note: $0.app, isReply: true, canTick: true) }
            + screen.tasks.map { Line(id: $0.id, title: $0.title, note: $0.note ?? "", isReply: false, canTick: !$0.isReminder) }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if title { HStack { Text("To do"); Spacer(); if !lines.isEmpty { Text("\(lines.count)") } }.font(.system(size: 12, weight: .semibold)).foregroundStyle(QuietInk()) }
            if lines.isEmpty {
                Spacer(); Text("Nothing is waiting for you.").font(.system(size: 15, weight: .medium)).foregroundStyle(Ink.text); Spacer()
            } else {
                ForEach(lines.prefix(rows)) { line in
                    HStack(spacing: 10) {
                        if line.canTick {
                            Button(intent: TickIntent(line.id, isReply: line.isReply)) { Image(systemName: "circle").font(.system(size: 19, weight: .light)).foregroundStyle(QuietInk()).frame(width: 24, height: 32).contentShape(Rectangle()) }
                                .buttonStyle(.plain).accessibilityLabel("Tick off \(line.title)")
                        } else { Image(systemName: "bell").font(.system(size: 14, weight: .light)).foregroundStyle(QuietInk()).frame(width: 24, height: 32) }
                        VStack(alignment: .leading, spacing: 1) {
                            Text(line.title).font(.system(size: 14.5, weight: .semibold)).foregroundStyle(Ink.text)
                            if !line.note.isEmpty { Text(line.note).font(.system(size: 11.5)).foregroundStyle(QuietInk()) }
                        }
                        .lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .frame(maxHeight: .infinity)
                }
                if lines.count < rows { Spacer(minLength: 0) }
            }
        }
    }
}

struct QuickAddView: View {
    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) { button("Meal", "fork.knife"); Rectangle().fill(Ink.line).frame(width: 1); button("Cash", "indianrupeesign") }
            Rectangle().fill(Ink.line).frame(height: 1)
            HStack(spacing: 0) { button("Task", "checklist"); Rectangle().fill(Ink.line).frame(width: 1); button("Text", "text.bubble") }
        }
    }
    private func button(_ name: String, _ symbol: String) -> some View {
        Button(intent: OpenAddIntent(name == "Text" ? "message" : name.lowercased())) {
            VStack(spacing: 7) {
                Image(systemName: symbol).font(.system(size: 20, weight: .light)).foregroundStyle(Ink.text).frame(height: 24).widgetAccentable()
                Text(name).font(.system(size: 11.5, weight: .medium)).foregroundStyle(QuietInk())
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity).contentShape(Rectangle())
        }
        .buttonStyle(.plain).accessibilityLabel("Add \(name.lowercased())")
    }
}
