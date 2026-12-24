import SwiftUI

/// The ground every page stands on.
struct PageGround: View {
    var body: some View { LinearGradient(colors: [.pair(0xFAFAFB, 0x15171A), .pair(0xF1F2F4, 0x0B0C0E)], startPoint: .top, endPoint: .center).ignoresSafeArea() }
}
struct Hairline: View { var inset: CGFloat = 0; var body: some View { Rectangle().fill(Ink.line).frame(height: 1).padding(.leading, inset) } }

/// A titled part of a page. Its rows sit on the page itself, with thin lines between them.
struct Part<Content: View>: View {
    var title: String?, action: (name: String, run: () -> Void)?
    @ViewBuilder let content: Content
    init(_ title: String? = nil, action: (name: String, run: () -> Void)? = nil, @ViewBuilder content: () -> Content) { self.title = title; self.action = action; self.content = content() }
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let title {
                HStack(alignment: .firstTextBaseline) {
                    Text(title).font(.system(size: 20, weight: .semibold)).tracking(-0.3).foregroundStyle(Ink.text).accessibilityAddTraits(.isHeader)
                    Spacer()
                    if let action { Button(action.name, action: action.run).font(.system(size: 15, weight: .medium)).foregroundStyle(Ink.quiet) }
                }
                .padding(.bottom, 10)
            }
            Hairline()
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct Line: View {
    let symbol: String, title: String
    var note: String?, value: String?, strong = true, lamp: Bool?
    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: symbol).font(.system(size: 18, weight: .light)).foregroundStyle(Ink.text).frame(width: 26).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.system(size: 16, weight: .medium)).foregroundStyle(Ink.text)
                if let note, !note.isEmpty { Text(note).font(.system(size: 13.5)).foregroundStyle(Ink.quiet) }
            }
            .multilineTextAlignment(.leading)
            Spacer(minLength: 8)
            if let value { Text(value).font(.figure(15, .medium)).foregroundStyle(strong ? Ink.text : Ink.quiet).fixedSize() }
            if let lamp { Lamp(on: lamp) }
        }
        .padding(.vertical, 12).contentShape(Rectangle()).accessibilityElement(children: .combine)
    }
}
/// A small light, like the ones on good equipment: lit when something is connected.
struct Lamp: View {
    @Environment(\.colorScheme) private var scheme
    let on: Bool
    var body: some View {
        Circle().fill(on ? Ink.text : .clear).frame(width: 8, height: 8).overlay(Circle().strokeBorder(on ? .clear : Ink.quiet.opacity(0.7), lineWidth: 1.2))
            .shadow(color: on && scheme == .dark ? .white.opacity(0.9) : .clear, radius: 5).animation(.bouncy(duration: 0.5), value: on).accessibilityLabel(on ? "On" : "Off")
    }
}
/// Rows with a hairline between each, and one after the last.
struct Rows<Item: Identifiable, Row: View>: View {
    let items: [Item]
    var inset: CGFloat = 40
    @ViewBuilder let row: (Item) -> Row
    var body: some View {
        ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
            VStack(spacing: 0) { row(item); Hairline(inset: i == items.count - 1 ? 0 : inset) }.transition(.blurReplace.combined(with: .move(edge: .top)))
        }
    }
}

/// Presses in, as if the figure were a real button.
struct PressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.965 : 1).opacity(configuration.isPressed ? 0.7 : 1)
            .rotation3DEffect(.degrees(configuration.isPressed ? 5 : 0), axis: (1, 0, 0), perspective: 0.5)
            .animation(configuration.isPressed ? .snappy(duration: 0.18) : .bouncy(duration: 0.4), value: configuration.isPressed)
            .sensoryFeedback(.impact(weight: .light), trigger: configuration.isPressed) { _, now in now }
    }
}

/// Something to tick off. The ring closes, the words are struck through, and the row folds away.
struct Tick: View {
    let title: String, note: String?, done: () -> Void
    @State private var ticked = false
    var body: some View {
        Button {
            guard !ticked else { return }
            withAnimation(.bouncy(duration: 0.45)) { ticked = true }
            Task { try? await Task.sleep(for: .milliseconds(520)); withAnimation(.smooth(duration: 0.4)) { done() } }
        } label: {
            HStack(alignment: .top, spacing: 14) {
                ZStack {
                    Circle().strokeBorder(Ink.quiet, lineWidth: 1.3).opacity(ticked ? 0 : 1)
                    Circle().fill(Ink.text).scaleEffect(ticked ? 1 : 0.01)
                    Image(systemName: "checkmark").font(.system(size: 11, weight: .bold)).foregroundStyle(Ink.page).scaleEffect(ticked ? 1 : 0.2).opacity(ticked ? 1 : 0)
                }
                .frame(width: 23, height: 23).padding(.horizontal, 1.5)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.system(size: 16, weight: .medium)).foregroundStyle(Ink.text).strikethrough(ticked).opacity(ticked ? 0.45 : 1)
                    if let note, !note.isEmpty { Text(note).font(.system(size: 13.5)).foregroundStyle(Ink.quiet).lineLimit(2).multilineTextAlignment(.leading) }
                }
                Spacer(minLength: 0)
            }
            .padding(.vertical, 12).contentShape(Rectangle())
        }
        .buttonStyle(.plain).sensoryFeedback(.success, trigger: ticked).accessibilityHint("Ticks it off")
    }
}

/// Text that rolls up from zeros the first time it is seen.
struct Rolling: View {
    let text: String
    var delay = 0.0
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var shown = false
    var body: some View {
        Text(shown || still ? text : text.replacing(/[0-9]/, with: "0")).contentTransition(.numericText()).animation(.smooth(duration: 0.9), value: text)
            .onAppear { withAnimation(.smooth(duration: 1).delay(delay)) { shown = true } }.accessibilityLabel(text)
    }
}
/// Comes up out of a blur when its page opens.
struct Arrive: ViewModifier {
    let delay: Double
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var here = false
    func body(content: Content) -> some View {
        content.opacity(here ? 1 : 0).blur(radius: here || still ? 0 : 9).offset(y: here || still ? 0 : 16).onAppear { withAnimation(.smooth(duration: 0.7).delay(still ? 0 : delay)) { here = true } }
    }
}
extension View { func arrive(_ delay: Double = 0) -> some View { modifier(Arrive(delay: delay)) } }

struct Quiet: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View { Text(text).font(.system(size: 15)).foregroundStyle(Ink.quiet).fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 13) }
}
struct TextButton: View {
    let title: String; let action: () -> Void
    init(_ title: String, action: @escaping () -> Void) { self.title = title; self.action = action }
    var body: some View { Button(action: action) { Text(title).font(.system(size: 16, weight: .semibold)).foregroundStyle(Ink.text).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 13).contentShape(Rectangle()) }.buttonStyle(.plain) }
}
struct MainButton: View {
    let title: String; var busy = false; let action: () -> Void
    init(_ title: String, busy: Bool = false, action: @escaping () -> Void) { self.title = title; self.busy = busy; self.action = action }
    var body: some View {
        Button(action: action) { HStack(spacing: 8) { if busy { ProgressView().tint(Ink.page) }; Text(title).font(.system(size: 17, weight: .semibold)) }.foregroundStyle(Ink.page).frame(maxWidth: .infinity).padding(.vertical, 5) }
            .buttonStyle(.borderedProminent).tint(Ink.text).buttonBorderShape(.capsule).controlSize(.large).disabled(busy)
    }
}
