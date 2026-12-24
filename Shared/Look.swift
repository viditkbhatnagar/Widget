import SwiftUI

extension Color {
    init(hex: UInt) {
        self.init(red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
    }
    /// One colour for light mode and one for dark.
    static func pair(_ light: UInt, _ dark: UInt) -> Color {
        Color(UIColor { UIColor(Color(hex: $0.userInterfaceStyle == .dark ? dark : light)) })
    }
}

enum Palette {
    static let page = Color.pair(0xF3F5F9, 0x0C101D)
    static let card = Color.pair(0xFFFFFF, 0x171D2E)
    static let ink = Color.pair(0x141B2D, 0xF2F4FA)
    static let quiet = Color.pair(0x5B657D, 0x9BA6BF)
    static let line = Color.pair(0xE6EAF2, 0x262E43)
    static let accent = Color.pair(0x2563D9, 0x7FA8FF)
    static let good = Color.pair(0x0B8457, 0x4CD3A0)
    static let warn = Color.pair(0xC2410C, 0xFFA36B)

    static func area(_ name: String) -> Color {
        switch name {
        case "work": .pair(0x2563D9, 0x7FA8FF)
        case "messages": .pair(0x7443DB, 0xB79DFF)
        case "expenses": .pair(0x0B8457, 0x4CD3A0)
        case "food": .pair(0xC85F0C, 0xFFAF66)
        case "health": .pair(0xCF3358, 0xFF91A8)
        default: .pair(0x0A7F91, 0x55CCDE)
        }
    }
    static func symbol(area: String) -> String {
        switch area {
        case "work": "briefcase.fill"
        case "messages": "bubble.left.fill"
        case "expenses": "indianrupeesign"
        case "food": "fork.knife"
        case "health": "heart.fill"
        default: "chart.line.uptrend.xyaxis"
        }
    }
    static func symbol(root: String) -> String {
        switch root {
        case "sleep": "moon.fill"
        case "calendar": "calendar"
        case "work": "briefcase.fill"
        case "messages": "bubble.left.fill"
        case "bills": "creditcard.fill"
        case "expenses": "indianrupeesign"
        case "food": "fork.knife"
        case "steps": "figure.walk"
        case "investments": "chart.line.uptrend.xyaxis"
        case "weather": "cloud.sun.fill"
        case "trips": "suitcase.fill"
        case "birthdays": "gift.fill"
        default: "checklist"
        }
    }
    static func payment(_ icon: String) -> (symbol: String, colour: Color) {
        switch icon {
        case "food_order": ("takeoutbag.and.cup.and.straw.fill", area("food"))
        case "eating_out": ("cup.and.saucer.fill", area("food"))
        case "groceries": ("basket.fill", area("expenses"))
        case "transport": ("car.fill", area("work"))
        case "travel": ("airplane", area("work"))
        case "shopping": ("bag.fill", area("messages"))
        case "bills": ("bolt.fill", area("investments"))
        case "subscriptions": ("play.rectangle.fill", area("messages"))
        case "medical": ("cross.case.fill", area("health"))
        case "rent": ("house.fill", area("investments"))
        case "fun": ("ticket.fill", area("health"))
        case "fitness": ("dumbbell.fill", area("health"))
        case "people": ("person.fill", area("work"))
        case "investment": ("chart.line.uptrend.xyaxis", area("investments"))
        case "transfer": ("arrow.left.arrow.right", quiet)
        case "income": ("arrow.down.left", good)
        case "cash": ("banknote.fill", area("expenses"))
        default: ("creditcard.fill", quiet)
        }
    }
}

/// The sky at an hour of the day. It sits behind what matters now.
enum Sky {
    private static let hours: [(Double, UInt, UInt)] = [
        (0, 0x0D1230, 0x272B5C), (5, 0x1A1F4B, 0x4A4486), (6.5, 0x35387A, 0xDE8878), (8.5, 0x2158B8, 0x7DB3EC), (12, 0x1A62C6, 0x6DB1F0),
        (16, 0x2A62BE, 0x9CC0E6), (17.8, 0x3B4F9F, 0xEBA268), (19, 0x2D2C6B, 0xC7647F), (20.5, 0x181C49, 0x584A8E), (24, 0x0D1230, 0x272B5C),
    ]
    private static func mix(_ a: UInt, _ b: UInt, _ t: Double) -> Color {
        func part(_ shift: UInt) -> Double { Double((a >> shift) & 255) * (1 - t) + Double((b >> shift) & 255) * t }
        return Color(red: part(16) / 255, green: part(8) / 255, blue: part(0) / 255)
    }
    static func colours(_ dayPart: Double) -> [Color] {
        let hour = min(max(dayPart * 24, 0), 23.999)
        let next = hours.firstIndex { $0.0 > hour } ?? hours.count - 1
        let a = hours[next - 1], b = hours[next]
        let t = (hour - a.0) / (b.0 - a.0)
        return [mix(a.1, b.1, t), mix(a.2, b.2, t)]
    }
    static func isNight(_ dayPart: Double) -> Bool { dayPart < 6.2 / 24 || dayPart > 18.6 / 24 }
}

struct SkyView: View {
    let now: Double
    var body: some View { LinearGradient(colors: Sky.colours(now), startPoint: .top, endPoint: .bottom) }
}

/// Midnight to midnight on one line: sleep, calls, meals, the best free gap, and now.
struct DayStrip: View {
    let strip: HubScreen.Strip
    var showHours = true

    var body: some View {
        VStack(spacing: 5) {
            GeometryReader { space in
                let width = space.size.width
                let height = space.size.height
                ZStack(alignment: .leading) {
                    Capsule().fill(.white.opacity(0.2)).frame(height: height * 0.62)
                    ForEach(Array(strip.sleep.enumerated()), id: \.offset) { _, s in
                        block(s, width).fill(Color(hex: 0xCBC6FF).opacity(0.85)).frame(width: length(s, width), height: height * 0.62).offset(x: s.from * width)
                    }
                    if let free = strip.free {
                        block(free, width).strokeBorder(.white.opacity(0.9), style: StrokeStyle(lineWidth: 1.2, dash: [3, 2.5])).frame(width: length(free, width), height: height * 0.62).offset(x: free.from * width)
                    }
                    ForEach(Array(strip.calls.enumerated()), id: \.offset) { _, c in
                        RoundedRectangle(cornerRadius: 3).fill(.white).frame(width: max(4, length(c, width)), height: height * 0.62).offset(x: c.from * width)
                    }
                    ForEach(Array(strip.meals.enumerated()), id: \.offset) { _, m in dot(Color(hex: 0xFFB86B), m, width, height) }
                    ForEach(Array(strip.trips.enumerated()), id: \.offset) { _, t in dot(Color(hex: 0x8FF0D0), t, width, height) }
                    marker(height).offset(x: min(max(strip.now * width - height / 2, 0), width - height))
                }
                .frame(maxHeight: .infinity)
            }
            .frame(height: 16)
            if showHours {
                HStack {
                    Text("12 am"); Spacer(); Text("6 am"); Spacer(); Text("Noon"); Spacer(); Text("6 pm"); Spacer(); Text("12 am")
                }
                .font(.system(size: 10, weight: .medium)).foregroundStyle(.white.opacity(0.78))
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Your day so far: \(strip.calls.count) calls, \(strip.meals.count) meals logged\(strip.free == nil ? "" : ", with a free gap ahead")")
    }

    private func length(_ s: HubScreen.Stretch, _ width: CGFloat) -> CGFloat { max(2, (s.to - s.from) * width) }
    private func block(_ s: HubScreen.Stretch, _ width: CGFloat) -> RoundedRectangle { RoundedRectangle(cornerRadius: 4) }
    private func dot(_ colour: Color, _ place: Double, _ width: CGFloat, _ height: CGFloat) -> some View {
        Circle().fill(colour).frame(width: 7, height: 7).overlay(Circle().stroke(.black.opacity(0.18), lineWidth: 0.5)).offset(x: place * width - 3.5)
    }
    private func marker(_ size: CGFloat) -> some View {
        Circle().fill(Sky.isNight(strip.now) ? Color(hex: 0xF4F1DE) : Color(hex: 0xFFD45C)).frame(width: size, height: size)
            .overlay(Circle().stroke(.white, lineWidth: 2)).shadow(color: .black.opacity(0.25), radius: 2, y: 1)
    }
}

/// Small icons that show what a line was worked out from.
struct Roots: View {
    let roots: [String]
    var size: CGFloat = 11
    private var names: String { roots.map { ["steps": "steps", "weather": "the air outside"][$0] ?? $0 }.formatted(.list(type: .and)) }
    var body: some View {
        if !roots.isEmpty {
            HStack(spacing: 5) {
                ForEach(roots, id: \.self) { Image(systemName: Palette.symbol(root: $0)) }
                Text("From your \(names)")
            }
            .font(.system(size: size, weight: .medium)).lineLimit(1)
            .accessibilityElement(children: .ignore).accessibilityLabel("From your \(names)")
        }
    }
}
