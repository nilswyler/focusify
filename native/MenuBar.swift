import AppKit

// Only display state travels in. Only fixed menu commands travel out.
struct Display: Decodable {
    let timer: String
    let playing: Bool
}

final class MenuBar: NSObject {
    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    private var playing = false
    private var timer = ""

    override init() {
        super.init()
        item.autosaveName = "focusify"
        guard let button = item.button else { exit(1) }
        let path = Bundle.main.url(forResource: "markTemplate@2x", withExtension: "png")
            ?? Bundle.main.executableURL!.deletingLastPathComponent()
            .appendingPathComponent("markTemplate@2x.png")
        let icon = NSImage(contentsOf: path) ?? NSImage(systemSymbolName: "waveform", accessibilityDescription: "Focusify")
        icon?.size = NSSize(width: 18, height: 18)
        icon?.isTemplate = true
        button.image = icon
        button.imagePosition = .imageLeading
        button.setAccessibilityLabel("Focusify")
        button.toolTip = "Focusify"
        button.target = self
        button.action = #selector(click)
        button.sendAction(on: [.leftMouseUp, .rightMouseUp])
        if ProcessInfo.processInfo.environment["FOCUSIFY_MENU_DIAGNOSTICS"] == "1" {
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                if let window = button.window {
                    let shown = window.occlusionState.contains(.visible)
                    let info = "Focusify menu visible=\(shown) frame=\(window.frame)\n"
                    FileHandle.standardError.write(Data(info.utf8))
                }
            }
        }
    }

    func update(_ display: Display) {
        playing = display.playing
        guard display.timer != timer else { return }
        timer = display.timer
        item.button?.attributedTitle = NSAttributedString(
            string: timer, attributes: [.font: NSFont.monospacedDigitSystemFont(ofSize: 12, weight: .medium)])
    }

    private func send(_ command: String) {
        FileHandle.standardOutput.write(Data((command + "\n").utf8))
    }

    @objc private func performCommand(_ sender: NSMenuItem) {
        if let command = sender.representedObject as? String { send(command) }
    }

    @objc private func click(_ sender: NSStatusBarButton) {
        let event = NSApp.currentEvent
        guard event?.type == .rightMouseUp || event?.modifierFlags.contains(.control) == true else {
            send("popup")
            return
        }
        let menu = NSMenu()
        func add(_ label: String, _ command: String) {
            let entry = menu.addItem(withTitle: label, action: #selector(performCommand), keyEquivalent: "")
            entry.target = self
            entry.representedObject = command
        }
        add(playing ? "Pause" : "Play", "toggle")
        add("Previous composition", "previous")
        add("Next composition", "next")
        menu.addItem(.separator())
        add("Open Focusify", "show")
        add("Settings…", "settings")
        add("Quit Focusify", "quit")
        item.menu = menu
        sender.performClick(nil)
        item.menu = nil
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let menu = MenuBar()
DispatchQueue.global(qos: .utility).async {
    let decoder = JSONDecoder()
    while let line = readLine() {
        if let display = try? decoder.decode(Display.self, from: Data(line.utf8)) {
            DispatchQueue.main.async { menu.update(display) }
        }
    }
    // EOF also removes the item if the parent process terminates unexpectedly.
    DispatchQueue.main.async { NSApp.terminate(nil) }
}
app.run()
