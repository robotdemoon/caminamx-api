/** Tipo real de un archivo por sus primeros bytes (no se confía en el mime ni en la extensión que manda el cliente). */
export function sniffMedia(b: Buffer): { ext: string; mime: string; kind: 'image' | 'video' } | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg', kind: 'image' };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png', kind: 'image' };
  if (b.subarray(0, 4).toString('latin1') === 'GIF8') return { ext: 'gif', mime: 'image/gif', kind: 'image' };
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return { ext: 'webp', mime: 'image/webp', kind: 'image' };
  if (b.subarray(4, 8).toString('latin1') === 'ftyp') return { ext: 'mp4', mime: 'video/mp4', kind: 'video' };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: 'webm', mime: 'video/webm', kind: 'video' };
  return null;
}
