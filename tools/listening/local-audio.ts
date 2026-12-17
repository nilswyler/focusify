// file:// media elements become silent when routed through Web Audio in Chrome.
// Convert the embedded, hash-checked MP3s to same-document URLs on first use.
const urls = new Map<string, string>()
export function localAudio(path: string) {
  const cached = urls.get(path)
  if (cached) return cached
  const tag = document.getElementById(path)
  if (!tag) return path
  const data = tag.textContent ?? ""
  const chunks: Uint8Array<ArrayBuffer>[] = []
  for (let offset = 0; offset < data.length; offset += 65536) {
    const part = atob(data.slice(offset, offset + 65536))
    const bytes = new Uint8Array(part.length)
    for (let i = 0; i < part.length; i++) bytes[i] = part.charCodeAt(i)
    chunks.push(bytes)
  }
  const url = URL.createObjectURL(new Blob(chunks, { type: "audio/mpeg" }))
  urls.set(path, url)
  tag.remove()
  return url
}
