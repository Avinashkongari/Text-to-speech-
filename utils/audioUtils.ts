/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Decodes a base64 string into a Uint8Array.
 */
export function decodeBase64ToBytes(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Extracts sample rate from mimeType such as "audio/L16;codec=pcm;rate=24000".
 */
export function extractSampleRate(mimeType?: string): number {
  if (!mimeType) return 24000;
  const match = mimeType.match(/rate=(\d+)/i);
  if (match && match[1]) {
    const parsed = parseInt(match[1], 10);
    if (parsed >= 8000 && parsed <= 96000) return parsed;
  }
  return 24000;
}

function isWavHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

/**
 * Wraps raw 16-bit signed little-endian PCM bytes in a standard 44-byte RIFF/WAVE header.
 */
export function pcmToWavBlob(
  pcmBytes: Uint8Array,
  sampleRate: number = 24000,
  numChannels: number = 1,
  bitsPerSample: number = 16
): Blob {
  if (isWavHeader(pcmBytes)) {
    return new Blob([pcmBytes], { type: 'audio/wav' });
  }

  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  return new Blob([header, pcmBytes], { type: 'audio/wav' });
}

/**
 * Computes normalized amplitude peaks from 16-bit PCM bytes for waveform rendering.
 */
export function computeWaveformPeaks(rawBytes: Uint8Array, barCount: number = 64): number[] {
  const offset = isWavHeader(rawBytes) ? 44 : 0;
  const pcmLen = Math.max(0, rawBytes.byteLength - offset);
  const sampleCount = Math.floor(pcmLen / 2);

  if (sampleCount === 0) {
    return Array.from({ length: barCount }, () => 0.15);
  }

  const dataView = new DataView(rawBytes.buffer, rawBytes.byteOffset + offset, sampleCount * 2);
  const blockSize = Math.max(1, Math.floor(sampleCount / barCount));
  const rawPeaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(sampleCount, start + blockSize);
    let sumSq = 0;
    let count = 0;
    // Sample stride for fast calculation on long clips
    const stride = Math.max(1, Math.floor((end - start) / 256));
    for (let s = start; s < end; s += stride) {
      const sample = dataView.getInt16(s * 2, true) / 32768;
      sumSq += sample * sample;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawPeaks.push(rms);
    if (rms > maxPeak) maxPeak = rms;
  }

  return rawPeaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
}

/**
 * Converts Gemini inlineData audio payload to a playable & downloadable WAV Blob + URL + metadata.
 */
export function buildPlayableAudioFromGemini(
  base64Data: string,
  mimeType?: string
): {
  blob: Blob;
  url: string;
  durationSec: number;
  sizeBytes: number;
  waveformPeaks: number[];
} {
  const rawBytes = decodeBase64ToBytes(base64Data);
  const lowerMime = (mimeType || '').toLowerCase();

  if (lowerMime.includes('mpeg') || lowerMime.includes('mp3') || lowerMime.includes('ogg') || lowerMime.includes('webm')) {
    const blob = new Blob([rawBytes], { type: mimeType || 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    return {
      blob,
      url,
      durationSec: 0,
      sizeBytes: blob.size,
      waveformPeaks: Array.from({ length: 64 }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.35))),
    };
  }

  const sampleRate = extractSampleRate(mimeType);
  const blob = pcmToWavBlob(rawBytes, sampleRate, 1, 16);
  const url = URL.createObjectURL(blob);
  const pcmDataBytes = isWavHeader(rawBytes) ? Math.max(0, rawBytes.byteLength - 44) : rawBytes.byteLength;
  const durationSec = pcmDataBytes / (sampleRate * 2);
  const waveformPeaks = computeWaveformPeaks(rawBytes, 64);

  return {
    blob,
    url,
    durationSec,
    sizeBytes: blob.size,
    waveformPeaks,
  };
}

/**
 * Triggers a browser download for a generated audio Blob.
 */
export function downloadAudioBlob(blob: Blob, filenameBase: string): void {
  const safeName = filenameBase
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'gemini-voice';

  const ext = blob.type.includes('mpeg') ? 'mp3' : blob.type.includes('ogg') ? 'ogg' : 'wav';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Converts a Blob/File to raw base64 (without data URI prefix).
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
