import { describe, expect, it } from 'vitest';
import { sniffMedia } from './media.js';

const pad = (b: number[]) => Buffer.from([...b, ...new Array(16).fill(0)]);
describe('sniffMedia', () => {
  it('reconoce imágenes y video por sus bytes', () => {
    expect(sniffMedia(pad([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe('jpg');
    expect(sniffMedia(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext).toBe('png');
    expect(sniffMedia(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(4)]))?.ext).toBe('webp');
    expect(sniffMedia(Buffer.concat([Buffer.alloc(4), Buffer.from('ftypmp42'), Buffer.alloc(4)]))?.kind).toBe('video');
  });
  it('rechaza lo demás (HTML, SVG, ejecutables)', () => {
    expect(sniffMedia(Buffer.from('<html><script>alert(1)</script></html>'))).toBeNull();
    expect(sniffMedia(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(sniffMedia(Buffer.from('MZ' + 'x'.repeat(30)))).toBeNull();
  });
});
