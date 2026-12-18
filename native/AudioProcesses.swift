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
    var sources = [AudioObjectID: OutputSource]()
    var processes: [AudioObjectID] { sources.keys.sorted() }
    var pids: Set<pid_t> { sources.values.reduce(into: []) { $0.formUnion($1.family) } }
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
        active.sources[id] = OutputSource(label: label, family: chain)
    }
    return active
}
