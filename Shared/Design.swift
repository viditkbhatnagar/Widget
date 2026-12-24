import SwiftUI
import WidgetKit

extension Color {
    init(hex: UInt) {
        self.init(red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
    }
    /// One colour for light mode and one for dark.
    static func pair(_ light: UInt, _ dark: UInt) -> Color {
        Color(UIColor { UIColor(Color(hex: $0.userInterfaceStyle == .dark ? dark : light)) })
    }
}

/// Black, white and metal. Orange means "now" and nothing else.
enum Ink {
    static let page = Color.pair(0xF1F2F4, 0x0B0C0E)
    static let raised = Color.pair(0xFFFFFF, 0x15171A)
    static let text = Color.pair(0x0E0F12, 0xF5F6F7)
    static let quiet = Color.pair(0x5C626C, 0x9197A1)
    static let line = Color.pair(0xDCDEE3, 0x262A2F)
    static let now = Color(hex: 0xFF6A2B)
    /// The same orange for words, dark enough to read on white.
    static let nowText = Color.pair(0xC2410C, 0xFF6A2B)
    static let sleep = Color.pair(0x8193AC, 0x7288A8)
    static let good = Color.pair(0x14794B, 0x63D49A)
    /// A switch that is on.
    static let on = Color.pair(0x0E0F12, 0x5E82B4)

    static func symbol(area: String) -> String {
        switch area {
        case "work": "briefcase"
        case "messages": "bubble.left"
        case "expenses": "indianrupeesign"
        case "food": "fork.knife"
        case "health": "figure.walk"
        default: "chart.line.uptrend.xyaxis"
        }
    }
    static func symbol(app: String) -> String {
        switch app {
        case "Messages": "message"
        case "Outlook", "Gmail", "Mail": "envelope"
        case "Jira", "Trello", "GitHub", "GitLab": "checklist"
        case "Teams", "Slack", "Google Chat": "person.2"
        default: "bubble.left"
        }
    }
    static func symbol(payment icon: String) -> String {
        switch icon {
        case "food_order": "takeoutbag.and.cup.and.straw"
        case "eating_out": "cup.and.saucer"
        case "groceries": "basket"
        case "transport": "car"
        case "travel": "airplane"
        case "shopping": "bag"
        case "bills": "bolt"
        case "subscriptions": "play.rectangle"
        case "medical": "cross.case"
        case "rent": "house"
        case "fun": "ticket"
        case "fitness": "dumbbell"
        case "people": "person"
        case "investment": "chart.line.uptrend.xyaxis"
        case "transfer": "arrow.left.arrow.right"
        case "income": "arrow.down.left"
        case "cash": "banknote"
        default: "creditcard"
        }
    }
    static func symbol(root: String) -> String {
        switch root {
        case "sleep": "moon"
        case "calendar": "calendar"
        case "work": "briefcase"
        case "messages": "bubble.left"
        case "bills": "creditcard"
        case "expenses": "indianrupeesign"
        case "food": "fork.knife"
        case "steps": "figure.walk"
        case "investments": "chart.line.uptrend.xyaxis"
        case "weather": "cloud.sun"
        case "trips": "suitcase"
        case "birthdays": "gift"
        default: "checklist"
        }
    }
}

/// Secondary words in a widget. A clear or tinted Home Screen drops the colours, so there they fade instead.
struct QuietInk: ShapeStyle {
    func resolve(in environment: EnvironmentValues) -> some ShapeStyle { environment.widgetRenderingMode == .fullColor ? Ink.quiet : Color.white.opacity(0.62) }
}

extension Font {
    /// Wide figures, like the numerals on an instrument.
    static func figure(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font { .system(size: size, weight: weight).width(.expanded) }
}

/// Where the parts of the dial are, as shares of its outer edge. They match the picture of the metal.
enum DialShape {
    static let picture = 1.04, channel = 0.723, width = 0.166
    /// Noon is at the top and midnight at the bottom, so the marker follows the sun.
    static func angle(_ part: Double) -> Angle { .degrees(90 + 360 * part) }
}

/// The day, midnight to midnight, on a metal ring: sleep, calls, the best free gap, meals, and now.
struct DialView<Middle: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.widgetRenderingMode) private var mode
    let strip: HubScreen.Strip
    /// Fewer and bolder marks, for when it is drawn small.
    var small = false
    @ViewBuilder let middle: Middle

    var body: some View {
        Image(small ? "dial-small" : "dial").resizable().widgetAccentedRenderingMode(.fullColor)
            .overlay { DialMarks(strip: strip) }
            .overlay { GeometryReader { g in middle.frame(width: g.size.width * 0.52, height: g.size.width * 0.52).position(x: g.size.width / 2, y: g.size.height / 2) } }
            .aspectRatio(1, contentMode: .fit)
            // On a clear or tinted Home Screen all writing turns white, so the metal has to be the black one.
            .environment(\.colorScheme, mode == .fullColor ? scheme : .dark)
            .accessibilityElement(children: .combine)
    }
}

struct DialMarks: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.widgetRenderingMode) private var mode
    let strip: HubScreen.Strip

    var body: some View {
        ZStack { day; hand.widgetAccentable() }.accessibilityLabel("Your day: \(strip.calls.count) calls\(strip.free == nil ? "" : ", with a free gap ahead")")
    }

    private var day: some View {
        Canvas { context, size in
            let r = size.width / 2 / DialShape.picture, c = CGPoint(x: size.width / 2, y: size.height / 2)
            let light = scheme == .dark ? Color.white : Color(hex: 0x15171B)
            func arc(_ from: Double, _ to: Double) -> Path {
                Path { $0.addArc(center: c, radius: r * DialShape.channel, startAngle: DialShape.angle(from), endAngle: DialShape.angle(max(to, from + 0.006)), clockwise: false) }
            }
            func round(_ width: Double) -> StrokeStyle { StrokeStyle(lineWidth: r * width, lineCap: .butt) }

            context.stroke(arc(0, strip.now), with: .color(light.opacity(0.07)), style: round(0.15))
            for s in strip.sleep { context.stroke(arc(s.from, s.to), with: .color(Ink.sleep.opacity(mode == .fullColor ? 0.85 : 0.42)), style: round(0.075)) }
            if let free = strip.free {
                context.stroke(arc(free.from, free.to), with: .color(light.opacity(0.5)), style: StrokeStyle(lineWidth: r * 0.02, dash: [r * 0.018, r * 0.034]))
            }
            for call in strip.calls {
                let past = call.to <= strip.now
                context.drawLayer { layer in
                    if !past && scheme == .dark { layer.addFilter(.shadow(color: .white.opacity(0.55), radius: r * 0.05)) }
                    layer.stroke(arc(call.from + 0.001, call.to - 0.001), with: .color(light.opacity(past ? 0.34 : 1)), style: round(0.1))
                }
            }
            for spot in strip.meals + strip.trips {
                let a = DialShape.angle(spot).radians, p = CGPoint(x: c.x + cos(a) * r * DialShape.channel, y: c.y + sin(a) * r * DialShape.channel), d = r * 0.052
                context.stroke(Path(ellipseIn: CGRect(x: p.x - d / 2, y: p.y - d / 2, width: d, height: d)), with: .color(light.opacity(0.8)), lineWidth: r * 0.014)
            }
        }
    }

    /// Now: one orange hand across the ring.
    private var hand: some View {
        Canvas { context, size in
            let r = size.width / 2 / DialShape.picture, c = CGPoint(x: size.width / 2, y: size.height / 2), a = DialShape.angle(strip.now).radians
            func point(_ share: Double) -> CGPoint { CGPoint(x: c.x + cos(a) * r * share, y: c.y + sin(a) * r * share) }
            context.drawLayer { layer in
                layer.addFilter(.shadow(color: Ink.now.opacity(scheme == .dark ? 0.9 : 0.45), radius: r * 0.06))
                layer.stroke(Path { $0.move(to: point(0.632)); $0.addLine(to: point(0.85)) }, with: .color(Ink.now), style: StrokeStyle(lineWidth: r * 0.03, lineCap: .round))
            }
        }
    }
}

struct DialMiddle: View {
    let middle: HubScreen.Middle
    let size: CGFloat
    var body: some View {
        VStack(spacing: size * 0.012) {
            Text(middle.big).font(.figure(size * (middle.big.count > 6 ? 0.108 : 0.125))).foregroundStyle(Ink.text).contentTransition(.numericText()).lineLimit(1).minimumScaleFactor(0.6)
            Text(middle.small).font(.system(size: max(9.5, size * 0.055), weight: .medium)).foregroundStyle(QuietInk()).lineLimit(2).minimumScaleFactor(0.85)
        }
        .multilineTextAlignment(.center)
    }
}

/// A figure with a word or two under it.
struct FigureView: View {
    let tile: HubScreen.Tile
    var size: CGFloat = 16
    var body: some View {
        VStack(alignment: .leading, spacing: size * 0.16) {
            Text(tile.figure).font(.figure(size)).foregroundStyle(Ink.text).contentTransition(.numericText())
            HStack(spacing: 3.5) {
                Image(systemName: Ink.symbol(area: tile.area)).font(.system(size: size * 0.58, weight: .medium)).widgetAccentable()
                Text(tile.unit).font(.system(size: size * 0.69, weight: .medium))
            }
            .foregroundStyle(QuietInk())
        }
        .lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore).accessibilityLabel("\(tile.label): \(tile.figure) \(tile.unit)")
    }
}
