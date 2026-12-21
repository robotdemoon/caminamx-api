import { describe, expect, it } from 'vitest';
import { sniffCv } from './cv.js';

describe('sniffCv', () => {
  it('reconoce PDF y Word por sus bytes', () => {
    expect(sniffCv(Buffer.from('%PDF-1.7 ...'))?.ext).toBe('pdf');
    expect(sniffCv(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0]))?.ext).toBe('doc');
    expect(sniffCv(Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('....word/document.xml')]))?.ext).toBe('docx');
  });
  it('rechaza lo demás (HTML, imágenes, ZIP cualquiera, ejecutables)', () => {
    expect(sniffCv(Buffer.from('<html><script>alert(1)</script></html>'))).toBeNull();
    expect(sniffCv(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))).toBeNull();
    expect(sniffCv(Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('virus.exe')]))).toBeNull();
    expect(sniffCv(Buffer.from('MZ' + 'x'.repeat(30)))).toBeNull();
  });
});
