import Foundation
import CoreAudio
import Darwin

import IOKit.pwr_mgt
func address(_ selector: AudioObjectPropertySelector) -> AudioObjectPropertyAddress {
    AudioObjectPropertyAddress(mSelector: selector, mScope: kAudioObjectPropertyScopeGlobal,
                               mElement: kAudioObjectPropertyElementMain)
}

func number(_ id: AudioObjectID, _ selector: AudioObjectPropertySelector) -> UInt32? {
    var key = address(selector)
    var value: UInt32 = 0, size: UInt32 = 4
    guard AudioObjectGetPropertyData(id, &key, 0, nil, &size, &value) == noErr else { return nil }
    return value
}

func name(_ id: AudioObjectID, _ pid: pid_t) -> String {
    var key = address(kAudioProcessPropertyBundleID)
    var value: Unmanaged<CFString>?
    var size = UInt32(MemoryLayout.size(ofValue: value))
    if AudioObjectGetPropertyData(id, &key, 0, nil, &size, &value) == noErr,
       let bundle = value?.takeRetainedValue() as String?, !bundle.isEmpty { return bundle }
    var bytes = [CChar](repeating: 0, count: 1024)
    if proc_name(pid, &bytes, UInt32(bytes.count)) > 0 { return String(cString: bytes) }
    return "pid-\(pid)"
}

let owner = getppid()
func family(_ pid: pid_t) -> Set<pid_t> {
    var result = Set<pid_t>()
    var current = pid
    for _ in 0..<12 {
        if current <= 1 || !result.insert(current).inserted { break }
        var info = proc_bsdinfo()
        let n = Int32(MemoryLayout<proc_bsdinfo>.size)
        if proc_pidinfo(current, PROC_PIDTBSDINFO, 0, &info, n) != n { break }
        current = pid_t(info.pbi_ppid)
    }
    return result
}

// A playing video can prevent display sleep even when its soundtrack is
// silent. Match the assertion PID to the output process or a parent browser.
func displayOwners() -> Set<pid_t>? {
    var data: Unmanaged<CFDictionary>?
    guard IOPMCopyAssertionsByProcess(&data) == kIOReturnSuccess,
          let raw = data?.takeRetainedValue() as? [NSNumber: [[String: Any]]] else { return nil }
    var owners = Set<pid_t>()
    for (id, assertions) in raw {
        for assertion in assertions {
            let type = assertion[kIOPMAssertionTypeKey] as? String
            if (type == "NoDisplaySleepAssertion" || type == "PreventUserIdleDisplaySleep"),
               (assertion[kIOPMAssertionLevelKey] as? Int) != 0 {
                owners.insert(id.int32Value)
            }
        }
    }
    return owners
}

struct Output {
    var processes = [AudioObjectID]()
    var pids = Set<pid_t>()
}

func scan(excluded: [String]) -> Output? {
    let sys = AudioObjectID(kAudioObjectSystemObject)
    var key = address(kAudioHardwarePropertyProcessObjectList)
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(sys, &key, 0, nil, &size) == noErr else { return nil }
    if size == 0 { return Output() }
    var ids = [AudioObjectID](repeating: 0, count: Int(size)/4)
    guard AudioObjectGetPropertyData(sys, &key, 0, nil, &size, &ids) == noErr else { return nil }
    var active = Output()
    for id in ids.prefix(Int(size)/4) {
        guard number(id, kAudioProcessPropertyIsRunningOutput) == 1,
              let raw = number(id, kAudioProcessPropertyPID), raw > 0, raw <= Int32.max else { continue }
        let pid = pid_t(raw)
        let chain = family(pid)
        if chain.contains(owner) || chain.isEmpty { continue }
        let label = name(id, pid).lowercased()
        if isNotificationSource(label) || excluded.contains(where: { label.contains($0) }) { continue }
        active.processes.append(id)
        active.pids.formUnion(chain)
    }
    active.processes.sort()
    return active
}

struct Settings: Decodable {
    let levels: Bool
    let excluded: [String]
}

struct Report: Encodable, Equatable {
    let status: String
    let busy: Bool
    let sounding: Bool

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
            return Report(status: "unavailable", busy: false, sounding: false)
        }
        let busy = !output.processes.isEmpty
        guard settings.levels else { return Report(status: "active", busy: busy, sounding: busy) }

        let device = busy ? number(AudioObjectID(kAudioObjectSystemObject),
                                   kAudioHardwarePropertyDefaultOutputDevice) : nil
        if output.processes != ids || device != route {
            meter = nil
            ids = output.processes
            route = device
            if busy {
                // Starting a tap can wait for the user's system permission decision.
                Report(status: "waiting", busy: lastReport?.busy ?? false, sounding: false).send()
                lastReport = nil
                started = ProcessInfo.processInfo.systemUptime
                meter = LevelMeter(processes: ids)
            }
        }
        if busy || !owners.isEmpty { owners = displayOwners() ?? owners }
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
        return Report(status: status, busy: active, sounding: sounding)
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
            usleep(config.levels && !monitor.ids.isEmpty ? 50_000 : 150_000)
        }
    }
}
