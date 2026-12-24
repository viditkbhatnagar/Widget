import SwiftUI

/// One part of the day, up close.
struct AreaPage: View {
    @Environment(HubModel.self) private var hub
    let area: String

    var body: some View {
        ScrollView {
            if let s = hub.screen, let tile = s.tiles.first(where: { $0.area == area }) {
                VStack(alignment: .leading, spacing: 32) {
                    VStack(alignment: .leading, spacing: 4) {
                        Rolling(text: tile.figure, delay: 0.15).font(.figure(58)).foregroundStyle(Ink.text).lineLimit(1).minimumScaleFactor(0.5)
                        Text(tile.unit).font(.system(size: 20, weight: .medium)).foregroundStyle(Ink.text)
                        Text(tile.note).font(.system(size: 16)).foregroundStyle(Ink.quiet)
                    }
                    .padding(.top, 10)
                    switch area {
                    case "work": work(s)
                    case "messages": messages(s)
                    case "food": food(s)
                    default: health(s)
                    }
                }
                .padding(.horizontal, 22).padding(.bottom, 40).frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .scrollIndicators(.hidden).background(PageGround()).navigationTitle(hub.screen?.tiles.first { $0.area == area }?.label ?? "").navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder private func work(_ s: HubScreen) -> some View {
        ForEach([("Today", s.calls), ("Tomorrow", s.tomorrow)].filter { !$0.1.isEmpty }, id: \.0) { name, calls in
            Part(name) {
                ForEach(Array(calls.enumerated()), id: \.offset) { _, c in
                    HStack(spacing: 14) {
                        RoundedRectangle(cornerRadius: 1.5).fill(c.now ? Ink.now : Ink.text).frame(width: 3, height: 34).opacity(c.past ? 0.3 : 1)
                        VStack(alignment: .leading, spacing: 2) { Text(c.title).font(.system(size: 16, weight: .medium)); Text(c.calendar).font(.system(size: 13.5)).foregroundStyle(Ink.quiet) }
                        Spacer(minLength: 8)
                        Text(c.time).font(.system(size: 14, weight: .medium)).foregroundStyle(Ink.quiet)
                    }
                    .lineLimit(1).foregroundStyle(Ink.text).opacity(c.past ? 0.5 : 1).padding(.vertical, 11).accessibilityElement(children: .combine)
                    Hairline()
                }
            }
        }
        if !s.trips.isEmpty {
            Part("Trips") {
                Rows(items: s.trips) { t in
                    Line(symbol: t.kind == "train" ? "tram" : "airplane", title: t.title, note: "\(t.when), PNR \(t.code)").contextMenu { Button("Remove", systemImage: "trash", role: .destructive) { hub.act(["do": "remove", "kind": "trip", "id": t.id]) } }
                }
            }
        }
        Part("Work tools") {
            if s.work.isEmpty { Quiet("Jira, GitLab, GitHub and Trello can show what’s due here."); TextButton("Connect one") { hub.connect("jira") } }
            Rows(items: s.work) { Line(symbol: "square.stack", title: $0.name, note: $0.text) }
        }
    }

    @ViewBuilder private func messages(_ s: HubScreen) -> some View {
        Part("Waiting for you") {
            if s.replies.isEmpty { Quiet("No one is waiting.") }
            Rows(items: s.replies) { WaitingRow(reply: $0, title: $0.who) }
        }
        ForEach(s.mail) { box in
            Part(box.account) {
                if box.waiting.isEmpty { Quiet("Nothing unread from people.") }
                ForEach(Array(box.waiting.enumerated()), id: \.offset) { _, m in Line(symbol: "envelope", title: m.who, note: m.subject); Hairline(inset: 40) }
            }
        }
    }

    @ViewBuilder private func food(_ s: HubScreen) -> some View {
        Part("Today") {
            if s.food.meals.isEmpty { Quiet("Say or type what you ate, and your iPhone estimates the energy.") }
            Rows(items: s.food.meals) { m in
                Line(symbol: "fork.knife", title: m.what, note: m.time, value: m.kcal.map { "\($0) kcal" })
                    .contextMenu { Button("Remove", systemImage: "trash", role: .destructive) { hub.act(["do": "remove", "kind": "meal", "id": m.id]) } }
            }
            TextButton("Log a meal") { hub.adding = .meal }
        }
        if s.food.protein > 0 { Quiet("About \(s.food.protein) g of protein so far. These are estimates.") }
    }

    @ViewBuilder private func health(_ s: HubScreen) -> some View {
        if s.health.week.contains(where: { $0.steps > 0 }) {
            VStack(alignment: .leading, spacing: 6) {
                Text("Steps").font(.system(size: 20, weight: .semibold)).tracking(-0.3).foregroundStyle(Ink.text)
                RodChart(rods: s.health.week.map { .init(label: $0.day, text: $0.steps.formatted(.number.locale(Locale(identifier: "en_IN"))), amount: Double($0.steps), today: $0.today) }).frame(height: 236).padding(.horizontal, -8)
            }
            VStack(alignment: .leading, spacing: 6) {
                Text("Sleep").font(.system(size: 20, weight: .semibold)).tracking(-0.3).foregroundStyle(Ink.text)
                RodChart(rods: s.health.week.map { .init(label: $0.day, text: "\($0.sleep / 60) h \($0.sleep % 60) min", amount: Double($0.sleep), today: $0.today) }).frame(height: 236).padding(.horizontal, -8)
            }
        } else { Part { Quiet("Steps and sleep show up once Apple Health is connected."); TextButton("Connect Apple Health") { hub.connect("health") } } }
        if let air = s.health.air {
            Part("Outside") { Line(symbol: "aqi.medium", title: air.place.isEmpty ? "Where you are" : air.place, note: air.temp.map { "\(Int($0.rounded()))°" }, value: air.aqi.map { "AQI \($0)" }) }
        }
    }
}

/// Someone waiting for an answer: tick them off, or go to the app they wrote in.
struct WaitingRow: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.openURL) private var openURL
    let reply: HubScreen.Reply, title: String
    var ticked: () -> Void = {}

    private var link: URL? {
        let schemes = ["WhatsApp": "whatsapp://", "Teams": "msteams://", "Outlook": "ms-outlook://", "Gmail": "googlegmail://", "Slack": "slack://", "Telegram": "tg://", "Messages": "sms:", "GitHub": "github://", "Trello": "trello://", "LinkedIn": "linkedin://", "Instagram": "instagram://"]
        return schemes[reply.app].flatMap { URL(string: $0) }
    }
    var body: some View {
        HStack(spacing: 0) {
            Tick(title: title, note: "\(reply.app)\(reply.when.map { ", \($0.lowercased())" } ?? ""). \(reply.text)") { ticked(); hub.act(["do": "remove", "kind": "reply", "id": reply.id]) }
            if let link {
                Button { openURL(link) } label: { Image(systemName: "arrow.up.right").font(.system(size: 15, weight: .regular)).foregroundStyle(Ink.quiet).frame(width: 44, height: 44, alignment: .trailing).contentShape(Rectangle()) }
                    .buttonStyle(PressStyle()).accessibilityLabel("Open \(reply.app)")
            }
        }
        .contextMenu { if reply.auto { Button("Never show this chat", systemImage: "bell.slash") { hub.act(["do": "ignore-chat", "id": reply.id]) } } }
    }
}
