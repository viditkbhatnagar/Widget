import SwiftUI
import UniformTypeIdentifiers

struct Connection: Identifiable, Hashable {
    let id, name, brings, symbol, area: String
    var colour: Color { Palette.area(area) }

    static let day = [
        Connection(id: "messages", name: "Texts, WhatsApp and Teams", brings: "Payments, bills, bookings and who is waiting", symbol: "bubble.left.and.bubble.right.fill", area: "messages"),
        Connection(id: "calendar", name: "Calendars and Reminders", brings: "Calls from every account on this iPhone", symbol: "calendar", area: "work"),
        Connection(id: "health", name: "Apple Health", brings: "Steps and sleep", symbol: "heart.fill", area: "health"),
        Connection(id: "holdings", name: "Zerodha", brings: "Shares and mutual funds, priced daily", symbol: "chart.line.uptrend.xyaxis", area: "investments"),
        Connection(id: "weather", name: "Weather and air", brings: "Rain and air quality where you are", symbol: "cloud.sun.fill", area: "work"),
    ]
    static let tools = [
        Connection(id: "gmail", name: "Gmail", brings: "Unread mail from people, in any number of accounts", symbol: "envelope.fill", area: "health"),
        Connection(id: "jira", name: "Jira", brings: "Issues assigned to you", symbol: "checklist", area: "work"),
        Connection(id: "gitlab", name: "GitLab", brings: "Your to-do list", symbol: "chevron.left.forwardslash.chevron.right", area: "food"),
        Connection(id: "github", name: "GitHub", brings: "Pull requests waiting for your review", symbol: "arrow.triangle.pull", area: "messages"),
        Connection(id: "trello", name: "Trello", brings: "Cards you’re on", symbol: "rectangle.split.2x1.fill", area: "investments"),
    ]
    static let all = day + tools

    /// What to show beside it, or nil when it isn't set up.
    @MainActor func state(_ s: HubScreen) -> String? {
        switch id {
        case "messages": s.seen.contains { $0.key == "bank" || $0.key.hasPrefix("app:") } ? "On" : nil
        case "calendar": CalendarReader.isOn ? "On" : nil
        case "health": HealthReader.isOn ? "On" : nil
        case "holdings": s.counts.holdings > 0 ? "\(s.counts.holdings) held" : nil
        case "weather": Air.place != nil ? "On" : nil
        case "gmail": Gmail.accounts.isEmpty ? nil : Gmail.accounts.count == 1 ? "1 account" : "\(Gmail.accounts.count) accounts"
        default: WorkTool(rawValue: id)?.isOn == true ? "On" : nil
        }
    }
}

struct ConnectPage: View {
    @Environment(HubModel.self) private var hub

    var body: some View {
        @Bindable var hub = hub
        NavigationStack(path: $hub.setup) {
            ScrollView {
                VStack(spacing: 26) {
                    if Store.isSample {
                        Panel {
                            Quiet("This is a sample day with invented people and amounts.")
                            Hairline(inset: 14)
                            PanelButton("Use my own data") { Store.isSample = false; hub.load(); Task { await hub.refresh(force: true) } }
                        }
                    }
                    Panel(title: "Your day") { list(Connection.day) }
                    Panel(title: "Mail and work tools") { list(Connection.tools) }
                    Panel(title: "LifeHub") {
                        row("widgets", "Add the widgets", "Home Screen and Lock Screen", "square.grid.2x2.fill")
                        Hairline(inset: 58)
                        row("settings", "Settings", "Your hours, what gets mentioned, your data", "gearshape.fill")
                    }
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 32)
            }
            .background(Palette.page).navigationTitle("Connect")
            .navigationDestination(for: String.self) { page($0) }
        }
    }
    private func list(_ items: [Connection]) -> some View {
        Rows(items: items) { c in
            let state = hub.screen.flatMap { c.state($0) }
            NavigationLink(value: c.id) { Line(symbol: c.symbol, colour: c.colour, title: c.name, note: c.brings, value: state ?? "Set up", valueColour: state == nil ? Palette.accent : Palette.quiet, valueSize: 14) }.buttonStyle(.plain)
        }
    }
    private func row(_ id: String, _ title: String, _ note: String, _ symbol: String) -> some View {
        NavigationLink(value: id) { Line(symbol: symbol, colour: Palette.quiet, title: title, note: note) }.buttonStyle(.plain)
    }

    @ViewBuilder private func page(_ id: String) -> some View {
        switch id {
        case "messages": MessagesSetup()
        case "calendar": CalendarSetup()
        case "health": HealthSetup()
        case "holdings": HoldingsSetup()
        case "weather": WeatherSetup()
        case "gmail": GmailSetup()
        case "widgets": WidgetHelp()
        case "settings": SettingsPage()
        default: if let tool = WorkTool(rawValue: id) { ToolSetup(tool: tool) }
        }
    }
}

/// The frame every setup page shares.
struct SetupFrame<Content: View>: View {
    let title: String, intro: String
    @ViewBuilder let content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 26) {
                Text(intro).font(.system(size: 17)).foregroundStyle(Palette.ink).fixedSize(horizontal: false, vertical: true).padding(.horizontal, 4)
                content
            }
            .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 32).frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Palette.page).navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }
}
struct Steps: View {
    var title: String?
    let steps: [LocalizedStringKey]
    init(_ title: String? = nil, _ steps: [LocalizedStringKey]) { self.title = title; self.steps = steps }
    var body: some View {
        Panel(title: title) {
            VStack(alignment: .leading, spacing: 14) {
                ForEach(Array(steps.enumerated()), id: \.offset) { i, step in
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text("\(i + 1)").font(.system(size: 15, weight: .semibold, design: .rounded)).foregroundStyle(Palette.accent).frame(width: 14, alignment: .trailing)
                        Text(step).font(.system(size: 16)).foregroundStyle(Palette.ink).fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(16)
        }
    }
}
struct MainButton: View {
    let title: String; var busy = false; let action: () -> Void
    init(_ title: String, busy: Bool = false, action: @escaping () -> Void) { self.title = title; self.busy = busy; self.action = action }
    var body: some View {
        Button(action: action) { HStack(spacing: 8) { if busy { ProgressView().tint(.white) }; Text(title).font(.system(size: 17, weight: .semibold)) }.frame(maxWidth: .infinity).padding(.vertical, 5) }
            .buttonStyle(.borderedProminent).buttonBorderShape(.capsule).controlSize(.large).disabled(busy)
    }
}
struct Field: View {
    let label: String; let example: String; var secret = false; @Binding var text: String
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label).font(.system(size: 13, weight: .medium)).foregroundStyle(Palette.quiet)
            Group { if secret { SecureField("Paste it here", text: $text) } else { TextField(example, text: $text).keyboardType(label == "Email" || label == "Gmail address" ? .emailAddress : .URL) } }
                .font(.system(size: 17)).textInputAutocapitalization(.never).autocorrectionDisabled()
        }
        .padding(14)
    }
}

private struct MessagesSetup: View {
    var body: some View { SetupFrame(title: "Texts, WhatsApp and Teams", intro: "One shortcut passes new messages to LifeHub as they arrive.") { EmptyView() } }
}

private struct CalendarSetup: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.openURL) private var openURL
    @State private var accounts = CalendarReader.accounts()
    @State private var refused = false

    var body: some View {
        SetupFrame(title: "Calendars and Reminders", intro: "LifeHub reads the calendars already on your iPhone: Google, Office, iCloud and any other. It never changes them.") {
            if accounts.isEmpty {
                MainButton("Allow calendars and reminders") {
                    Task {
                        let ok = await CalendarReader.ask()
                        accounts = CalendarReader.accounts()
                        refused = !ok
                        if ok { await hub.refresh(force: true) }
                    }
                }
                if refused { Panel { Quiet("Calendars are switched off for LifeHub. Turn on Full Access in Settings."); Hairline(inset: 14); PanelButton("Open Settings") { openURL(URL(string: UIApplication.openSettingsURLString)!) } } }
            }
            ForEach(accounts) { account in
                Panel(title: account.name) {
                    ForEach(Array(account.calendars.enumerated()), id: \.element.id) { i, c in
                        if i > 0 { Hairline(inset: 14) }
                        Toggle(c.name, isOn: Binding(get: { !CalendarReader.hidden.contains(c.id) }, set: { on in
                            if on { CalendarReader.hidden.remove(c.id) } else { CalendarReader.hidden.insert(c.id) }
                            accounts = CalendarReader.accounts()
                            Task { await CalendarReader.update(); hub.load(); Store.reloadWidgets() }
                        }))
                        .font(.system(size: 16)).tint(Palette.accent).padding(.horizontal, 14).padding(.vertical, 9)
                    }
                }
            }
            Steps("To add another Google or Office account", ["Open the **Settings** app, then **Apps**, then **Calendar**.", "Tap **Calendar Accounts**, then **Add Account**.", "Sign in and keep **Calendars** and **Reminders** switched on.", "Come back here. Its calendars show up on their own."])
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in accounts = CalendarReader.accounts() }
    }
}

private struct HealthSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var on = HealthReader.isOn
    var body: some View {
        SetupFrame(title: "Apple Health", intro: "LifeHub reads your steps, activity and sleep. It never writes anything to Health.") {
            if on {
                Panel { Quiet(hub.screen?.health.steps == nil ? "Connected, but there are no steps for today. If that looks wrong, open Health, tap your picture, then Apps, then LifeHub, and switch everything on." : "Connected. Steps and sleep update through the day.") }
            } else {
                MainButton("Connect Apple Health") { Task { on = await HealthReader.ask(); await hub.refresh(force: true) } }
                Quiet("Tap Turn On All on the next screen, then Allow.")
            }
            Panel(title: "Sleep") { Quiet("Without an Apple Watch, your iPhone records sleep only if a Sleep schedule is on in Health.") }
        }
    }
}

private struct HoldingsSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var picking = false
    var body: some View {
        SetupFrame(title: "Zerodha", intro: "Import your holdings once. After that LifeHub gets the official closing prices every evening, from AMFI for funds and from NSE and BSE for shares.") {
            Steps(nil, ["In the **Kite** app, tap your user ID at the bottom right.", "Under **Console**, tap **Portfolio**, then **Holdings**.", "Tap the **XLSX** download and save it to **Files**.", "Come back and tap **Choose the file**."])
            MainButton("Choose the file") { picking = true }
            Panel(title: "Keeping it current") { Quiet("When a SIP goes through, the fund house texts you the units, and LifeHub adds them. After you buy or sell shares, import the file again.") }
        }
        .fileImporter(isPresented: $picking, allowedContentTypes: [UTType("org.openxmlformats.spreadsheetml.sheet") ?? .data, .commaSeparatedText, .spreadsheet]) { result in
            if case .success(let url) = result { hub.importHoldings(url) }
        }
    }
}

private struct WeatherSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var on = Air.place != nil
    var body: some View {
        SetupFrame(title: "Weather and air", intro: "LifeHub asks Open-Meteo for the weather and air quality near you. It sends only a rough position, to about 10 km.") {
            if on, let air = hub.screen?.health.air {
                Panel { Line(symbol: "aqi.medium", colour: Palette.area("work"), title: air.place.isEmpty ? "Where you are" : air.place, note: air.temp.map { "\(Int($0.rounded()))°" }, value: air.aqi.map { "AQI \($0)" }) }
            } else {
                MainButton("Use my location") { Task { on = await PlaceFinder.shared.ask(); await hub.refresh(force: true) } }
            }
        }
    }
}

private struct GmailSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var accounts = Gmail.accounts
    @State private var address = ""
    @State private var password = ""
    @State private var busy = false
    @State private var problem: String?

    var body: some View {
        SetupFrame(title: "Gmail", intro: "Shows people whose mail you haven’t opened in the last three days. LifeHub reads senders and subjects only, and never marks anything as read.") {
            if !accounts.isEmpty {
                Panel(title: "Connected") {
                    Rows(items: accounts.map { Account(id: $0) }, inset: 14) { a in
                        HStack { Text(a.id).font(.system(size: 16)).foregroundStyle(Palette.ink); Spacer(); Button("Remove", role: .destructive) { Gmail.remove(a.id); accounts = Gmail.accounts; hub.load() }.font(.system(size: 15)) }.padding(14)
                    }
                }
            }
            Panel(title: accounts.isEmpty ? "Add an account" : "Add another account") {
                Field(label: "Gmail address", example: "you@gmail.com", text: $address)
                Hairline(inset: 14)
                Field(label: "App password", example: "", secret: true, text: $password)
            }
            if let problem { Quiet(problem) }
            MainButton("Connect", busy: busy) {
                busy = true
                Task { problem = await Gmail.add(address, password: password); busy = false; if problem == nil { address = ""; password = "" }; accounts = Gmail.accounts; hub.load() }
            }
            .disabled(address.isEmpty || password.isEmpty)
            Panel(title: "What an app password is") {
                Quiet("It’s a 16-letter password that Google makes for one app. You need 2-Step Verification switched on. It stays in this iPhone’s Keychain, and you can cancel it on the same page at any time. Work accounts often don’t allow them.")
                Hairline(inset: 14)
                Link(destination: URL(string: "https://myaccount.google.com/apppasswords")!) { Text("Make one at Google").font(.system(size: 16, weight: .medium)).frame(maxWidth: .infinity, alignment: .leading).padding(14) }
            }
        }
    }
    private struct Account: Identifiable { let id: String }
}

private struct ToolSetup: View {
    @Environment(HubModel.self) private var hub
    let tool: WorkTool
    @State private var values: [String: String] = [:]
    @State private var on = false
    @State private var busy = false
    @State private var problem: String?

    var body: some View {
        SetupFrame(title: tool.name, intro: "\(Connection.tools.first { $0.id == tool.id }?.brings ?? ""), counted by due date. LifeHub only reads.") {
            if on {
                Panel {
                    Quiet(hub.screen?.work.first { $0.id == tool.id }?.text ?? "Connected.")
                    Hairline(inset: 14)
                    Button("Disconnect", role: .destructive) { tool.disconnect(); on = false; hub.load() }.font(.system(size: 16, weight: .medium)).frame(maxWidth: .infinity, alignment: .leading).padding(14)
                }
            } else {
                Panel {
                    Quiet(tool.help.text)
                    Hairline(inset: 14)
                    Link(destination: URL(string: tool.help.link)!) { Text("Open \(tool.name)").font(.system(size: 16, weight: .medium)).frame(maxWidth: .infinity, alignment: .leading).padding(14) }
                }
                Panel(title: "Then paste it here") {
                    ForEach(Array(tool.fields.enumerated()), id: \.element.key) { i, f in
                        if i > 0 { Hairline(inset: 14) }
                        Field(label: f.label, example: f.example, secret: f.secret, text: Binding(get: { values[f.key] ?? "" }, set: { values[f.key] = $0 }))
                    }
                }
                if let problem { Quiet(problem) }
                MainButton("Connect", busy: busy) {
                    busy = true
                    Task { problem = await tool.update(with: values); busy = false; on = tool.isOn; if on { values = [:] }; hub.load(); Store.reloadWidgets() }
                }
                .disabled(tool.fields.contains { (values[$0.key] ?? "").isEmpty && !(tool == .gitlab && $0.key == "site") })
                Quiet("The token stays in this iPhone’s Keychain. LifeHub sends it only to \(tool.name).")
            }
        }
        .onAppear { on = tool.isOn }
    }
}

private struct WidgetHelp: View {
    var body: some View {
        SetupFrame(title: "Add the widgets", intro: "The large one is the best place to start. It shows your whole day at once.") {
            Steps("Home Screen", ["Hold an empty spot until the icons move.", "Tap **Edit** at the top left, then **Add Widget**.", "Search for **LifeHub** and swipe to the large size.", "Tap **Add Widget**, then **Done**."])
            Steps("Lock Screen", ["Hold the Lock Screen, then tap **Customize**.", "Tap the space under the clock.", "Choose **LifeHub**."])
            Panel(title: "Siri") { Quiet("Say “Log a meal in LifeHub”, “Log cash in LifeHub” or “Add a task in LifeHub”.") }
        }
    }
}

private struct SettingsPage: View {
    @Environment(HubModel.self) private var hub
    @State private var name = ""
    @State private var accounts = ""
    @State private var deleting = false

    private func set(_ values: [String: Any]) { hub.act(["do": "settings", "settings": values]) }
    private func time(_ key: String, _ value: String) -> Binding<Date> {
        Binding(get: {
            let p = value.split(separator: ":").compactMap { Int($0) }
            return Calendar.current.date(bySettingHour: p.first ?? 10, minute: p.last ?? 0, second: 0, of: .now) ?? .now
        }, set: { let p = Calendar.current.dateComponents([.hour, .minute], from: $0); set([key: String(format: "%02d:%02d", p.hour!, p.minute!)]) })
    }
    private func words(_ text: String) -> [String] { text.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } }

    var body: some View {
        if let s = hub.screen {
            Form {
                Section("Your day") {
                    DatePicker("Work starts", selection: time("dayStarts", s.settings.dayStarts), displayedComponents: .hourAndMinute)
                    DatePicker("Work ends", selection: time("dayEnds", s.settings.dayEnds), displayedComponents: .hourAndMinute)
                    Stepper("Sleep goal: \(String(format: "%g", Double(s.settings.sleepTarget) / 60)) hours", value: Binding(get: { s.settings.sleepTarget }, set: { set(["sleepTarget": $0]) }), in: 300...600, step: 30)
                }
                Section {
                    TextField("Your name", text: $name).onSubmit { set(["ownNames": words(name)]) }
                    TextField("Last 4 digits of your accounts", text: $accounts).keyboardType(.numbersAndPunctuation).onSubmit { set(["ownAccounts": words(accounts)]) }
                } header: { Text("You") } footer: { Text("Your name is used to spot group messages that mention you. Your account endings keep transfers between your own accounts out of spending. Separate several with commas.") }
                Section("Worth mentioning") {
                    ForEach(s.rules) { rule in
                        Toggle(rule.name, isOn: Binding(get: { rule.on }, set: { on in set(["off": on ? s.settings.off.filter { $0 != rule.id } : s.settings.off + [rule.id]]) }))
                    }
                }
                Section("Your data") {
                    Toggle("Show the sample day", isOn: Binding(get: { Store.isSample }, set: { Store.isSample = $0; hub.load() }))
                    ShareLink("Export a copy", item: Store.export())
                    Button("Delete everything in LifeHub", role: .destructive) { deleting = true }
                }
            }
            .scrollContentBackground(.hidden).background(Palette.page).navigationTitle("Settings").navigationBarTitleDisplayMode(.inline)
            .onAppear { name = s.settings.ownNames.joined(separator: ", "); accounts = s.settings.ownAccounts.joined(separator: ", ") }
            .onDisappear { set(["ownNames": words(name), "ownAccounts": words(accounts)]) }
            .confirmationDialog("Delete all payments, meals, tasks and holdings from LifeHub? This can’t be undone.", isPresented: $deleting, titleVisibility: .visible) { Button("Delete everything", role: .destructive) { Store.deleteEverything(); hub.load() } }
        }
    }
}
