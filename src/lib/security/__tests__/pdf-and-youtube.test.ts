import { describe, expect, it } from 'vitest';
import {
  generateRandomStorageKey,
  isPdfMagicBytes,
} from '../pdf';
import { extractYouTubeVideoId } from '@/features/resources/youtube';
import { extractGoogleDriveFileId } from '@/features/resources/google-drive';

describe('PDF and YouTube validation helpers', () => {
  it('validates %PDF- magic bytes', () => {
    const valid = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
    const invalid = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00]); // ZIP header
    expect(isPdfMagicBytes(valid)).toBe(true);
    expect(isPdfMagicBytes(invalid)).toBe(false);
    expect(isPdfMagicBytes(new Uint8Array([0x25, 0x50]))).toBe(false);
  });

  it('generates unique random storage keys under the expected prefix', () => {
    const k1 = generateRandomStorageKey('pending');
    const k2 = generateRandomStorageKey('pending');
    expect(k1).toMatch(/^pending\/[0-9a-f-]+\.pdf$/);
    expect(k1).not.toBe(k2);
  });

  it('extracts 11-char YouTube video IDs and rejects non-YouTube URLs', () => {
    expect(
      extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    ).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12')).toBe(
      'dQw4w9WgXcQ'
    );
    expect(
      extractYouTubeVideoId('https://evil.example.com/watch?v=dQw4w9WgXcQ')
    ).toBeNull();
    expect(extractYouTubeVideoId('not-a-url')).toBeNull();
  });

  it('extracts Google Drive file IDs and rejects non-Drive URLs', () => {
    expect(
      extractGoogleDriveFileId(
        'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz12345/view?usp=sharing'
      )
    ).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz12345');
    expect(
      extractGoogleDriveFileId(
        'https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz12345'
      )
    ).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz12345');
    expect(
      extractGoogleDriveFileId(
        'https://evil.example.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz12345/view'
      )
    ).toBeNull();
  });
});
