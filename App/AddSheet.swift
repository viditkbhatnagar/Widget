import SwiftUI

enum AddKind: String, CaseIterable, Identifiable {
    case meal, cash, task, message
    var id: String { rawValue }
    var name: String { rawValue.capitalized }
    var prompt: String {
        switch self {
        case .meal: "2 roti, dal and curd"
        case .cash: "What was it for?"
        case .task: "What do you need to do?"
        case .message: "Paste a bank, bill or booking message"
        }
    }
    var note: String {
        switch self {
        case .meal: "Your iPhone estimates the energy."
        case .cash: "Card and UPI payments come from your bank’s texts, so add only cash here."
        case .task: "Reminders from the Reminders app show up on their own."
        case .message: "The message is read on this iPhone and isn’t kept."
        }
    }
}

struct AddSheet: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.dismiss) private var dismiss
    @State var kind: AddKind
    @State private var text = ""
    @State private var amount = ""
    @State private var working = false
    @State private var said: String?
    @FocusState private var focus: Field?
    private enum Field { case text, amount }

    private var rupees: Double? { Double(amount.replacing(",", with: "")).flatMap { $0 > 0 ? $0 : nil } }
    private var ready: Bool { !working && !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && (kind != .cash || rupees != nil) }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 18) {
                Picker("What to add", selection: $kind) { ForEach(AddKind.allCases) { Text($0.name).tag($0) } }.pickerStyle(.segmented)
                VStack(spacing: 0) {
                    if kind == .cash {
                        HStack(spacing: 6) {
                            Text("₹").foregroundStyle(Palette.quiet)
                            TextField("0", text: $amount).keyboardType(.decimalPad).focused($focus, equals: .amount).accessibilityLabel("Amount in rupees")
                        }
                        .font(.system(size: 30, weight: .semibold, design: .rounded)).padding(16)
                        Hairline(inset: 16)
                    }
                    TextField(kind.prompt, text: $text, axis: .vertical).lineLimit(kind == .message ? 4...8 : 1...4).font(.system(size: 18)).focused($focus, equals: .text).padding(16)
                }
                .background(Palette.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                HStack(alignment: .firstTextBaseline) {
                    Text(said ?? kind.note).font(.system(size: 14)).foregroundStyle(said == nil ? Palette.quiet : Palette.ink).fixedSize(horizontal: false, vertical: true)
                    Spacer()
                    if kind == .message && text.isEmpty { PasteButton(payloadType: String.self) { found in Task { @MainActor in text = found.first ?? "" } }.buttonBorderShape(.capsule) }
                }
                Spacer(minLength: 0)
            }
            .padding(20).background(Palette.page)
            .navigationTitle("Add").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel", role: .cancel) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button(action: add) { if working { ProgressView() } else { Text("Add") } }.disabled(!ready) }
            }
        }
        .presentationDetents([.medium, .large])
        .onAppear { aim() }
        .onChange(of: kind) { said = nil; aim() }
    }
    private func aim() { focus = kind == .cash ? .amount : .text }

    private func add() {
        let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
        working = true
        Task {
            switch kind {
            case .meal: said = await Meals.log(words)
            case .cash: said = Store.act(["do": "cash", "amount": rupees ?? 0, "what": words])
            case .task: said = Store.act(["do": "task", "title": words])
            case .message: said = Store.read(message: words)
            }
            hub.load()
            working = false
            // A message can turn out to hold nothing, so that answer stays up until it is read.
            if kind == .message { text = "" } else { try? await Task.sleep(for: .seconds(kind == .meal ? 1.4 : 0.5)); dismiss() }
        }
    }
}
