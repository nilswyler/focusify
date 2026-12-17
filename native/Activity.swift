import Foundation
import CoreAudio
import Darwin

// Only query HAL metadata. No process taps, buffers, input devices or recordings.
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
func isOurs(_ pid: pid_t) -> Bool {
    var current = pid
    for _ in 0..<12 {
        if current == owner { return true }
        if current <= 1 { break }
        var info = proc_bsdinfo()
        let n = Int32(MemoryLayout<proc_bsdinfo>.size)
        if proc_pidinfo(current, PROC_PIDTBSDINFO, 0, &info, n) != n { break }
        current = pid_t(info.pbi_ppid)
    }
    return false
}

func scan() -> [String]? {
    let sys = AudioObjectID(kAudioObjectSystemObject)
    var key = address(kAudioHardwarePropertyProcessObjectList)
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(sys, &key, 0, nil, &size) == noErr else { return nil }
    if size == 0 { return [] }
    var ids = [AudioObjectID](repeating: 0, count: Int(size)/4)
    guard AudioObjectGetPropertyData(sys, &key, 0, nil, &size, &ids) == noErr else { return nil }
    var active = Set<String>()
    for id in ids.prefix(Int(size)/4) {
        guard number(id, kAudioProcessPropertyIsRunningOutput) == 1,
              let raw = number(id, kAudioProcessPropertyPID), raw > 0, raw <= Int32.max else { continue }
        let pid = pid_t(raw)
        if !isOurs(pid) { active.insert(name(id, pid)) }
    }
    return active.sorted()
}

while getppid() == owner {
    autoreleasepool {
        if let active = scan(), let data = try? JSONEncoder().encode(active) {
            FileHandle.standardOutput.write(data + Data([10]))
        } else { print("null"); fflush(stdout) }
    }
    usleep(200_000)
}
