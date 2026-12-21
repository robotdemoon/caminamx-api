export interface CvKind { ext: 'pdf' | 'doc' | 'docx'; mime: string }

export const CV_MAX_BYTES = 5 * 1024 * 1024;

/** Identifica PDF y Word por sus bytes; la extensión y el tipo que manda el navegador no se creen. */
export function sniffCv(b: Buffer): CvKind | null {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return { ext: 'pdf', mime: 'application/pdf' };
  if (b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return { ext: 'doc', mime: 'application/msword' };
  // .docx es un ZIP que contiene la carpeta word/ (un ZIP cualquiera no pasa).
  if (b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) && b.includes('word/document.xml')) {
    return { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  }
  return null;
}
