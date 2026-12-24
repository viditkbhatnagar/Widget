import SwiftUI

struct MoneyPage: View {
    @Environment(HubModel.self) private var hub
    @State private var picked: HubScreen.Payment?
    @State private var addingSip = false

    var body: some View {
        NavigationStack {
            ScrollView {
                if let s = hub.screen {
                    VStack(alignment: .leading, spacing: 34) {
                        week(s.money)
                        coming(s.money)
                        InvestmentsPart(investments: s.investments)
                        if !s.money.categories.isEmpty { month(s.money) }
                        payments(s.money)
                    }
                    .padding(.horizontal, 22).padding(.top, 6).padding(.bottom, 40)
                }
            }
            .scrollIndicators(.hidden).background(PageGround()).navigationTitle("Money").navigationBarTitleDisplayMode(.inline).refreshable { await hub.refresh(force: true) }
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Add", systemImage: "plus") { hub.adding = .cash } } }
        }
        .sheet(item: $picked) { PaymentSheet(payment: $0) }
        .sheet(isPresented: $addingSip) { SipSheet() }
    }

    private func week(_ money: HubScreen.Money) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Rolling(text: money.week, delay: 0.1).font(.figure(52)).foregroundStyle(Ink.text).lineLimit(1).minimumScaleFactor(0.6)
            Text("this week").font(.system(size: 20, weight: .medium)).foregroundStyle(Ink.text)
            if let compare = money.compare { Text(compare).font(.system(size: 16)).foregroundStyle(Ink.quiet) }
            RodChart(rods: money.week7.map { .init(label: $0.day, text: $0.text, amount: $0.amount, today: $0.today) }).frame(height: 246).padding(.horizontal, -8).padding(.top, 14)
        }
    }

    private func coming(_ money: HubScreen.Money) -> some View {
        Part("Coming up", action: ("Add a SIP", { addingSip = true })) {
            if money.coming.isEmpty { Quiet("Bills and auto-pays show up here when your bank texts you about them.") }
            Rows(items: money.coming) { c in
                Menu {
                    if c.kind != "sip" { Button("Mark as paid", systemImage: "checkmark") { hub.act(["do": "paid", "id": c.id]); hub.done += 1 } }
                    Button("Remove", systemImage: "trash", role: .destructive) { hub.act(["do": "remove", "kind": c.kind == "sip" ? "sip" : "bill", "id": c.id]) }
                } label: { Line(symbol: symbol(c.kind), title: c.title, note: c.when, value: c.amount) }
                .buttonStyle(.plain)
            }
        }
    }
    private func symbol(_ kind: String) -> String {
        switch kind {
        case "card_bill": "creditcard"
        case "autopay": "arrow.triangle.2.circlepath"
        case "sip": "chart.line.uptrend.xyaxis"
        default: "doc.text"
        }
    }

    private func month(_ money: HubScreen.Money) -> some View {
        Part("\(money.monthName), \(money.month) so far") {
            VStack(spacing: 17) {
                ForEach(Array(money.categories.enumerated()), id: \.element.id) { i, c in
                    VStack(spacing: 7) {
                        HStack { Text(c.name).font(.system(size: 15.5, weight: .medium)); Spacer(); Text(c.amount).font(.figure(14, .medium)) }.foregroundStyle(Ink.text)
                        GrowingBar(share: c.share, delay: Double(i) * 0.05)
                    }
                    .accessibilityElement(children: .ignore).accessibilityLabel("\(c.name), \(c.amount)")
                }
            }
            .padding(.top, 16)
        }
    }

    @ViewBuilder private func payments(_ money: HubScreen.Money) -> some View {
        if money.days.isEmpty {
            Part("Payments") { Quiet("Payments appear on their own once LifeHub can read your bank’s texts."); TextButton("Set up bank texts") { hub.connect("messages") } }
        } else {
            LazyVStack(spacing: 30) {
                ForEach(money.days) { day in
                    Part(day.label, action: (day.total, {})) {
                        Rows(items: day.payments) { p in
                            Button { picked = p } label: { Line(symbol: Ink.symbol(payment: p.icon), title: p.merchant, note: "\(p.note), \(p.detail)", value: p.amount, strong: p.counted || !p.out) }.buttonStyle(.plain)
                        }
                    }
                }
            }
        }
    }
}

private struct GrowingBar: View {
    let share: Double, delay: Double
    @State private var shown = false
    var body: some View {
        GeometryReader { g in
            Capsule().fill(Ink.line).overlay(alignment: .leading) { Capsule().fill(Ink.text).frame(width: shown ? max(4, g.size.width * share) : 4) }
        }
        .frame(height: 3).onScrollVisibilityChange(threshold: 0.6) { seen in if seen { withAnimation(.smooth(duration: 0.9).delay(delay)) { shown = true } } }
    }
}

private struct InvestmentsPart: View {
    @Environment(HubModel.self) private var hub
    let investments: HubScreen.Investments?
    @State private var all = false
    var body: some View {
        Part("Investments") {
            if let i = investments {
                VStack(alignment: .leading, spacing: 3) {
                    Rolling(text: i.value).font(.figure(32)).foregroundStyle(Ink.text).lineLimit(1).minimumScaleFactor(0.6)
                    if let change = i.change, let percent = i.percent, let day = i.day { Text("\(change) (\(percent)) on \(day)").font(.system(size: 16, weight: .medium)).foregroundStyle(i.up ? Ink.good : Ink.text) }
                    if let gain = i.gain { Text(gain).font(.system(size: 15)).foregroundStyle(Ink.quiet) }
                }
                .padding(.vertical, 16).accessibilityElement(children: .combine)
                Hairline()
                Rows(items: Array(all ? i.each[...] : i.each.prefix(5)), inset: 0) { h in
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 2) { Text(h.name).font(.system(size: 15.5, weight: .medium)).foregroundStyle(Ink.text); Text(h.quantity).font(.system(size: 13.5)).foregroundStyle(Ink.quiet) }.lineLimit(1)
                        Spacer(minLength: 8)
                        VStack(alignment: .trailing, spacing: 2) {
                            Text(h.value).font(.figure(14, .medium)).foregroundStyle(Ink.text)
                            if let percent = h.percent { Text(percent).font(.system(size: 13.5, weight: .medium)).foregroundStyle(h.up ? Ink.good : Ink.quiet) }
                        }
                        .fixedSize()
                    }
                    .padding(.vertical, 11).accessibilityElement(children: .combine)
                }
                if i.each.count > 5 { TextButton(all ? "Show fewer" : "Show all \(i.each.count)") { withAnimation(.smooth(duration: 0.4)) { all.toggle() } } }
            } else {
                Quiet("Import your Zerodha holdings once. Prices then update every evening.")
                TextButton("Import holdings") { hub.connect("holdings") }
            }
        }
    }
}

private struct PaymentSheet: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.dismiss) private var dismiss
    let payment: HubScreen.Payment
    private static let categories = [("food_order", "Food orders"), ("groceries", "Groceries"), ("eating_out", "Eating out"), ("transport", "Transport"), ("travel", "Travel"), ("shopping", "Shopping"), ("bills", "Bills"), ("subscriptions", "Subscriptions"), ("medical", "Medical"), ("rent", "Rent"), ("fun", "Fun"), ("fitness", "Fitness"), ("fees", "Fees"), ("people", "People"), ("other", "Other")]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 30) {
                    VStack(alignment: .leading, spacing: 4) {
                        Rolling(text: payment.amount).font(.figure(44)).foregroundStyle(Ink.text).lineLimit(1).minimumScaleFactor(0.6)
                        Text(payment.detail).font(.system(size: 16)).foregroundStyle(Ink.quiet)
                    }
                    if payment.out {
                        Part("Category") {
                            Wrap(spacing: 8) {
                                ForEach(Self.categories, id: \.0) { key, name in
                                    let on = payment.counted && payment.category == key
                                    Button { done(["do": "recategorise", "id": payment.id, "category": key]) } label: {
                                        Text(name).font(.system(size: 15, weight: .medium)).foregroundStyle(on ? Ink.page : Ink.text).padding(.horizontal, 14).padding(.vertical, 9)
                                            .background { if on { Capsule().fill(Ink.text) } else { Capsule().strokeBorder(Ink.line, lineWidth: 1.2) } }
                                    }
                                    .buttonStyle(PressStyle()).accessibilityAddTraits(on ? .isSelected : [])
                                }
                            }
                            .padding(.top, 14)
                        }
                        Part("Not spending?") {
                            TextButton("It’s a transfer to myself") { done(["do": "not-spending", "id": payment.id, "nature": "own_transfer"]) }; Hairline()
                            TextButton("It’s an investment") { done(["do": "not-spending", "id": payment.id, "nature": "investment"]) }; Hairline()
                            TextButton("It’s a card bill payment") { done(["do": "not-spending", "id": payment.id, "nature": "card_payment"]) }; Hairline()
                        }
                    }
                    Button("Remove this payment", role: .destructive) { done(["do": "remove", "kind": "payment", "id": payment.id]) }.font(.system(size: 16, weight: .medium)).tint(.red)
                }
                .padding(22).frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(PageGround()).navigationTitle(payment.merchant).navigationBarTitleDisplayMode(.inline)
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
                    Button("Add") { hub.act(["do": "sip", "name": name, "amount": Double(amount.replacing(",", with: "")) ?? 0, "day": day]); hub.done += 1; dismiss() }
                        .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || (Double(amount.replacing(",", with: "")) ?? 0) <= 0)
                }
            }
        }
        .presentationDetents([.medium])
    }
}
