import Foundation
import CoreAudio
import Darwin

struct Settings: Decodable {
    let levels: Bool
    let excluded: [String]
}

struct Report: Encodable, Equatable {
    let status: String
    let busy: Bool
    let sounding: Bool
    var media = false

    func send() {
        if let data = try? JSONEncoder().encode(self) {
            FileHandle.standardOutput.write(data + Data([10]))
        }
    }
}

final class Monitor {
    let settings: Settings
    var hold = PlaybackHold()
    var meter: LevelMeter?
    var ids = [AudioObjectID]()
    // In mixed playback isolate media activity so a silent music player
    // cannot make a beep in another app eligible for instant ducking.
    var mediaIDs = [AudioObjectID]()
    var mediaMeter: LevelMeter?
    var route: UInt32?
    var owners = Set<pid_t>()
    var verified = false
    var started: TimeInterval = 0
    var lastReport: Report?
    var lastSent: TimeInterval = 0

    init(_ settings: Settings) { self.settings = settings }

    func poll() -> Report {
        guard let output = scan(excluded: settings.excluded) else {
            meter = nil
            ids = []
            mediaMeter = nil
            mediaIDs = []
            owners = []
            hold = PlaybackHold()
            return Report(status: "unavailable", busy: false, sounding: false)
        }
        let streams = output.processes
        let busy = !streams.isEmpty
        if busy || !owners.isEmpty { owners = displayOwners() ?? owners }
        let players = streams.filter { output.sources[$0]?.isMedia(displayOwners: owners) == true }
        guard settings.levels else {
            let active = hold.update(now: ProcessInfo.processInfo.systemUptime, output: busy,
                                     audible: nil, displayOwners: owners, outputFamily: output.pids)
            return Report(status: "active", busy: active, sounding: busy, media: !players.isEmpty)
        }

        let device = busy ? number(AudioObjectID(kAudioObjectSystemObject),
                                   kAudioHardwarePropertyDefaultOutputDevice) : nil
        let isolated = players.count == streams.count ? [] : players
        let regroup = isolated != mediaIDs || device != route || streams != ids
        if regroup {
            mediaMeter = nil
            mediaIDs = isolated
        }
        if streams != ids || device != route {
            meter = nil
            ids = streams
            route = device
            if busy {
                // Starting a tap can wait for the user's system permission decision.
                Report(status: "waiting", busy: lastReport?.busy ?? false, sounding: false).send()
                lastReport = nil
                started = ProcessInfo.processInfo.systemUptime
                meter = LevelMeter(processes: ids)
            }
        }
        if regroup && !mediaIDs.isEmpty && meter != nil {
            mediaMeter = LevelMeter(processes: mediaIDs)
        }
        let now = ProcessInfo.processInfo.systemUptime
        let signal = meter?.audible()
        // Some systems supply only zeroes until access is approved. Keep
        // stream-based detection until we have actually measured sound.
        if signal == true { verified = true }
        let active = hold.update(now: now, output: busy, audible: verified ? signal : nil,
                                 displayOwners: owners, outputFamily: output.pids)
        let status: String
        if !busy { status = verified ? "levels" : "ready" }
        else if meter == nil { status = "fallback" }
        else if signal != nil && verified { status = "levels" }
        else { status = now - started < 1 ? "waiting" : "fallback" }
        // Only current sound can start an interruption. A display assertion or
        // the tail of a sound may keep an existing interruption active.
        let sounding = busy && (signal == true || status == "fallback")
        let media = !players.isEmpty && (isolated.isEmpty || mediaMeter?.audible() == true)
        return Report(status: status, busy: active, sounding: sounding, media: media)
    }

    func step() {
        let report = poll()
        let now = ProcessInfo.processInfo.systemUptime
        if report != lastReport || now - lastSent >= (report.busy ? 0.1 : 0.2) {
            report.send()
            lastReport = report
            lastSent = now
        }
    }
}

@main
struct Activity {
    static func main() {
        guard let line = readLine(),
              let config = try? JSONDecoder().decode(Settings.self, from: Data(line.utf8)) else { return }
        let monitor = Monitor(config)
        while getppid() == owner {
            autoreleasepool { monitor.step() }
            usleep(monitor.lastReport?.busy == true ? 50_000 : 80_000)
        }
    }
}
