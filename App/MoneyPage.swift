import SwiftUI

struct MoneyPage: View {
    @Environment(HubModel.self) private var hub
    @State private var picked: HubScreen.Payment?
    @State private var addingSip = false

    var body: some View {
        NavigationStack {
            ScrollView {
                if let s = hub.screen {
                    VStack(spacing: 28) {
                        WeekPanel(money: s.money)
                        coming(s.money)
                        InvestmentsPanel(investments: s.investments)
                        if !s.money.categories.isEmpty { month(s.money) }
                        payments(s.money)
                    }
                    .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 32)
                }
            }
            .background(Palette.page).navigationTitle("Money").refreshable { await hub.refresh(force: true) }
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Add", systemImage: "plus") { hub.adding = .cash } } }
        }
        .sheet(item: $picked) { PaymentSheet(payment: $0) }
        .sheet(isPresented: $addingSip) { SipSheet() }
    }

    private func coming(_ money: HubScreen.Money) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Coming up").font(.system(size: 17, weight: .semibold)).foregroundStyle(Palette.ink).accessibilityAddTraits(.isHeader)
                Spacer()
                Button("Add a SIP") { addingSip = true }.font(.system(size: 15, weight: .medium))
            }
            .padding(.horizontal, 4)
            Panel {
                if money.coming.isEmpty { Quiet("Bills and auto-pays show up here when your bank texts you about them.") }
                Rows(items: money.coming) { c in
                    Menu {
                        if c.kind != "sip" { Button("Mark as paid", systemImage: "checkmark") { hub.act(["do": "paid", "id": c.id]) } }
                        Button("Remove", systemImage: "trash", role: .destructive) { hub.act(["do": "remove", "kind": c.kind == "sip" ? "sip" : "bill", "id": c.id]) }
                    } label: {
                        Line(symbol: symbol(c.kind), colour: Palette.area(c.kind == "sip" ? "investments" : "expenses"), title: c.title, note: c.when, value: c.amount, noteColour: c.soon ? Palette.warn : Palette.quiet)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
    private func symbol(_ kind: String) -> String {
        switch kind {
        case "card_bill": "creditcard.fill"
        case "autopay": "arrow.triangle.2.circlepath"
        case "sip": "chart.line.uptrend.xyaxis"
        default: "doc.text.fill"
        }
    }

    private func month(_ money: HubScreen.Money) -> some View {
        Panel(title: "\(money.monthName), \(money.month) so far") {
            VStack(spacing: 15) {
                ForEach(money.categories) { c in
                    VStack(spacing: 6) {
                        HStack { Text(c.name).foregroundStyle(Palette.ink); Spacer(); Text(c.amount).fontWeight(.semibold).fontDesign(.rounded).foregroundStyle(Palette.ink).monospacedDigit() }.font(.system(size: 15))
                        GeometryReader { g in Capsule().fill(Palette.line).overlay(alignment: .leading) { Capsule().fill(Palette.area("expenses")).frame(width: max(5, g.size.width * c.share)) } }.frame(height: 5)
                    }
                    .accessibilityElement(children: .ignore).accessibilityLabel("\(c.name), \(c.amount)")
                }
            }
            .padding(16)
        }
    }

    @ViewBuilder private func payments(_ money: HubScreen.Money) -> some View {
        if money.days.isEmpty {
            Panel(title: "Payments") { Quiet("Payments appear on their own once LifeHub can read your bank’s texts."); Hairline(inset: 14); PanelButton("Set up bank texts") { hub.connect("messages") } }
        } else {
            LazyVStack(spacing: 20) {
                ForEach(money.days) { day in
                    VStack(alignment: .leading, spacing: 10) {
                        HStack { Text(day.label).fontWeight(.semibold).foregroundStyle(Palette.ink); Spacer(); Text(day.total).fontDesign(.rounded).foregroundStyle(Palette.quiet).monospacedDigit() }.font(.system(size: 16)).padding(.horizontal, 4).accessibilityElement(children: .combine)
                        Panel {
                            Rows(items: day.payments) { p in
                                let look = Palette.payment(p.icon)
                                Button { picked = p } label: { Line(symbol: look.symbol, colour: look.colour, title: p.merchant, note: "\(p.note), \(p.detail)", value: p.amount, valueColour: p.out ? (p.counted ? Palette.ink : Palette.quiet) : Palette.good) }.buttonStyle(.plain)
                            }
                        }
                    }
                }
            }
        }
    }
}

private struct WeekPanel: View {
    let money: HubScreen.Money
    @State private var picked: Int?
    private var shown: Int { picked ?? money.week7.firstIndex(where: \.today) ?? 0 }

    var body: some View {
        Panel {
            VStack(alignment: .leading, spacing: 4) {
                Text("This week").font(.system(size: 15, weight: .medium)).foregroundStyle(Palette.quiet)
                Text(money.week).font(.system(size: 38, weight: .semibold, design: .rounded)).foregroundStyle(Palette.ink).monospacedDigit()
                if let compare = money.compare { Text(compare).font(.system(size: 15)).foregroundStyle(money.over ? Palette.warn : Palette.quiet) }
                let most = max(money.week7.map(\.amount).max() ?? 1, 1)
                HStack(alignment: .bottom, spacing: 8) {
                    ForEach(Array(money.week7.enumerated()), id: \.offset) { i, bar in
                        Button { withAnimation(.snappy(duration: 0.2)) { picked = i } } label: {
                            VStack(spacing: 6) {
                                Text(i == shown ? bar.text : " ").font(.system(size: 12, weight: .semibold, design: .rounded)).foregroundStyle(Palette.ink).fixedSize().frame(width: 1)
                                RoundedRectangle(cornerRadius: 6).fill(Palette.area("expenses").opacity(i == shown ? 1 : 0.28)).frame(height: max(5, 92 * bar.amount / most))
                                Text(bar.day).font(.system(size: 12, weight: bar.today ? .bold : .regular)).foregroundStyle(bar.today ? Palette.ink : Palette.quiet)
                            }
                            .frame(maxWidth: .infinity).contentShape(Rectangle())
                        }
                        .buttonStyle(.plain).accessibilityLabel("\(bar.day), \(bar.text)")
                    }
                }
                .frame(height: 140, alignment: .bottom).padding(.top, 10)
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(18)
        }
    }
}

private struct InvestmentsPanel: View {
    @Environment(HubModel.self) private var hub
    let investments: HubScreen.Investments?
    @State private var all = false

    var body: some View {
        Panel(title: "Investments") {
            if let i = investments {
                VStack(alignment: .leading, spacing: 4) {
                    Text(i.value).font(.system(size: 30, weight: .semibold, design: .rounded)).foregroundStyle(Palette.ink).monospacedDigit()
                    if let change = i.change, let percent = i.percent, let day = i.day { Text("\(change) (\(percent)) on \(day)").font(.system(size: 15, weight: .medium)).foregroundStyle(i.up ? Palette.good : Palette.warn) }
                    if let gain = i.gain { Text(gain).font(.system(size: 14)).foregroundStyle(Palette.quiet) }
                }
                .frame(maxWidth: .infinity, alignment: .leading).padding(16).accessibilityElement(children: .combine)
                Hairline(inset: 0)
                Rows(items: Array(all ? i.each[...] : i.each.prefix(5)), inset: 14) { h in
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 2) { Text(h.name).font(.system(size: 15, weight: .medium)).foregroundStyle(Palette.ink); Text(h.quantity).font(.system(size: 13)).foregroundStyle(Palette.quiet) }.lineLimit(1)
                        Spacer(minLength: 8)
                        VStack(alignment: .trailing, spacing: 2) {
                            Text(h.value).font(.system(size: 15, weight: .semibold, design: .rounded)).foregroundStyle(Palette.ink)
                            if let percent = h.percent { Text(percent).font(.system(size: 13, weight: .medium)).foregroundStyle(h.up ? Palette.good : Palette.warn) }
                        }
                        .monospacedDigit()
                    }
                    .padding(.horizontal, 14).padding(.vertical, 10).accessibilityElement(children: .combine)
                }
                if i.each.count > 5 { Hairline(inset: 14); PanelButton(all ? "Show fewer" : "Show all \(i.each.count)") { withAnimation(.snappy) { all.toggle() } } }
            } else {
                Quiet("Import your Zerodha holdings once. Prices then update every evening.")
                Hairline(inset: 14)
                PanelButton("Import holdings") { hub.connect("holdings") }
            }
        }
    }
}

struct Quiet: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View { Text(text).font(.system(size: 15)).foregroundStyle(Palette.quiet).fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading).padding(14) }
}
struct PanelButton: View {
    let title: String; let action: () -> Void
    init(_ title: String, action: @escaping () -> Void) { self.title = title; self.action = action }
    var body: some View { Button(action: action) { Text(title).font(.system(size: 16, weight: .medium)).frame(maxWidth: .infinity, alignment: .leading).padding(14).contentShape(Rectangle()) } }
}

private struct PaymentSheet: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.dismiss) private var dismiss
    let payment: HubScreen.Payment
    private static let categories = [("food_order", "Food orders"), ("groceries", "Groceries"), ("eating_out", "Eating out"), ("transport", "Transport"), ("travel", "Travel"), ("shopping", "Shopping"), ("bills", "Bills"), ("subscriptions", "Subscriptions"), ("medical", "Medical"), ("rent", "Rent"), ("fun", "Fun"), ("fitness", "Fitness"), ("fees", "Fees"), ("people", "People"), ("other", "Other")]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 24) {
                    VStack(spacing: 4) {
                        Text(payment.amount).font(.system(size: 38, weight: .semibold, design: .rounded)).monospacedDigit()
                        Text(payment.detail).font(.system(size: 15)).foregroundStyle(Palette.quiet)
                    }
                    .foregroundStyle(Palette.ink)
                    if payment.out {
                        Panel(title: "Category") {
                            Wrap(spacing: 8) {
                                ForEach(Self.categories, id: \.0) { key, name in
                                    let on = payment.counted && payment.category == key
                                    Button(name) { done(["do": "recategorise", "id": payment.id, "category": key]) }
                                        .font(.system(size: 15, weight: .medium)).foregroundStyle(on ? Palette.card : Palette.ink).padding(.horizontal, 13).padding(.vertical, 9)
                                        .background(on ? Palette.accent : Palette.page, in: Capsule()).buttonStyle(.plain).accessibilityAddTraits(on ? .isSelected : [])
                                }
                            }
                            .padding(14)
                        }
                        Panel(title: "Not spending?") {
                            PanelButton("It’s a transfer to myself") { done(["do": "not-spending", "id": payment.id, "nature": "own_transfer"]) }
                            Hairline(inset: 14)
                            PanelButton("It’s an investment") { done(["do": "not-spending", "id": payment.id, "nature": "investment"]) }
                            Hairline(inset: 14)
                            PanelButton("It’s a card bill payment") { done(["do": "not-spending", "id": payment.id, "nature": "card_payment"]) }
                        }
                    }
                    Button("Remove this payment", role: .destructive) { done(["do": "remove", "kind": "payment", "id": payment.id]) }.font(.system(size: 16, weight: .medium))
                }
                .padding(16)
            }
            .background(Palette.page).navigationTitle(payment.merchant).navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
    private func done(_ action: [String: Any]) { hub.act(action); dismiss() }
}

/// Lays its views out in lines, like words.
struct Wrap: Layout {
    var spacing: CGFloat = 8
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize { place(proposal.width ?? 320, subviews).size }
    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (view, point) in zip(subviews, place(bounds.width, subviews).points) { view.place(at: CGPoint(x: bounds.minX + point.x, y: bounds.minY + point.y), proposal: .unspecified) }
    }
    private func place(_ width: CGFloat, _ views: Subviews) -> (points: [CGPoint], size: CGSize) {
        var points: [CGPoint] = [], x: CGFloat = 0, y: CGFloat = 0, line: CGFloat = 0
        for view in views {
            let size = view.sizeThatFits(.unspecified)
            if x > 0, x + size.width > width { x = 0; y += line + spacing; line = 0 }
            points.append(CGPoint(x: x, y: y))
            x += size.width + spacing
            line = max(line, size.height)
        }
        return (points, CGSize(width: width, height: y + line))
    }
}

private struct SipSheet: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var amount = ""
    @State private var day = 5
    var body: some View {
        NavigationStack {
            Form {
                TextField("Fund name", text: $name)
                TextField("Rupees each month", text: $amount).keyboardType(.numberPad)
                Picker("Day of the month", selection: $day) { ForEach(1...31, id: \.self) { Text("\($0)").tag($0) } }
            }
            .navigationTitle("Add a SIP").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel", role: .cancel) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add") { hub.act(["do": "sip", "name": name, "amount": Double(amount.replacing(",", with: "")) ?? 0, "day": day]); dismiss() }
                        .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || (Double(amount.replacing(",", with: "")) ?? 0) <= 0)
                }
            }
        }
        .presentationDetents([.medium])
    }
}
