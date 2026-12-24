import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// "Share to LifeHub" in WhatsApp, Teams, Outlook and other apps.
@objc(ShareController) final class ShareController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        Task { @MainActor [weak self] in
            guard let self else { return }
            let text = await sharedText()
            let page = UIHostingController(rootView: ShareSheet(text: text) { [weak self] in self?.extensionContext?.completeRequest(returningItems: nil) })
            addChild(page)
            page.view.frame = view.bounds
            page.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            view.addSubview(page.view)
            page.didMove(toParent: self)
        }
    }
    private func sharedText() async -> String {
        for item in extensionContext?.inputItems as? [NSExtensionItem] ?? [] {
            for file in item.attachments ?? [] {
                if file.canLoadObject(ofClass: String.self), let text = await load(String.self, from: file) { return text }
                if file.canLoadObject(ofClass: URL.self), let link = await load(URL.self, from: file) { return link.isFileURL ? (try? String(contentsOf: link, encoding: .utf8)) ?? "" : link.absoluteString }
            }
            if let text = item.attributedContentText?.string, !text.isEmpty { return text }
        }
        return ""
    }
    private func load<T: _ObjectiveCBridgeable>(_ type: T.Type, from file: NSItemProvider) async -> T? where T._ObjectiveCType: NSItemProviderReading {
        await withCheckedContinuation { done in _ = file.loadObject(ofClass: type) { found, _ in done.resume(returning: found) } }
    }
}

private struct ShareSheet: View {
    enum Kind: String, CaseIterable { case reply = "Reply to", task = "Task", message = "Payment" }
    let text: String
    let close: () -> Void
    @State private var kind = Kind.reply
    @State private var who = ""
    @State private var app = "WhatsApp"
    @State private var said: String?
    @FocusState private var typing: Bool

    var body: some View {
        NavigationStack {
            Form {
                Picker("Add as", selection: $kind) { ForEach(Kind.allCases, id: \.self) { Text($0.rawValue) } }.pickerStyle(.segmented).listRowBackground(Color.clear).listRowInsets(EdgeInsets())
                if kind == .reply {
                    Section {
                        TextField("Who is it from?", text: $who).focused($typing).textInputAutocapitalization(.words)
                        Picker("App", selection: $app) { ForEach(["WhatsApp", "Teams", "Outlook", "Gmail", "Instagram", "Messages", "Other"], id: \.self, content: Text.init) }
                    }
                }
                Section { Text(text.isEmpty ? "There’s no text in what you shared." : text).lineLimit(8).foregroundStyle(text.isEmpty ? .secondary : .primary) } footer: { if let said { Text(said) } }
            }
            .navigationTitle("LifeHub").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel", action: close) }
                ToolbarItem(placement: .confirmationAction) { Button("Add", action: add).disabled(kind == .reply ? who.trimmingCharacters(in: .whitespaces).isEmpty : text.isEmpty) }
            }
        }
        .onAppear { typing = true }
    }
    private func add() {
        switch kind {
        case .reply: Store.act(["do": "reply", "who": who, "app": app == "Other" ? "another app" : app, "text": text]); close()
        case .task: Store.act(["do": "task", "title": text]); close()
        case .message:
            said = Store.read(message: text)
            Task { try? await Task.sleep(for: .seconds(1.6)); close() }
        }
    }
}
