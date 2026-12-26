import { MB, type Background } from './types';
import type { Message } from '../../ui/i18n.svelte';

export class MediaError extends Error {
  constructor(readonly label: Message) {
    super(label);
  }
}

const unsupported = () =>
  new MediaError('Unsupported background format or codec.');
const decodeError = () =>
  new MediaError('This background could not be decoded.');

function ascii(bytes: Uint8Array, start: number, length: number) {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

function* boxes(bytes: Uint8Array, start = 0, end = bytes.length) {
  const view = new DataView(bytes.buffer);
  while (start + 8 <= end) {
    const type = ascii(bytes, start + 4, 4);
    let size = view.getUint32(start);
    let header = 8;
    if (size === 1 && start + 16 <= end) {
      size = Number(view.getBigUint64(start + 8));
      header = 16;
    } else if (size === 0) size = end - start;
    if (size < header || size > end - start) throw unsupported();
    yield { type, start: start + header, end: start + size };
    start += size;
  }
}

function* ebml(bytes: Uint8Array, start = 0, end = bytes.length) {
  function read(strip: boolean) {
    let mask = 128;
    let width = 1;
    const first = bytes[start++] ?? 0;
    if (!first) throw unsupported();
    while (!(first & mask)) {
      mask >>= 1;
      width++;
    }
    if (start + width - 1 > end || (!strip && width > 4)) throw unsupported();
    let value = strip ? first & (mask - 1) : first;
    let unknown = strip && value === mask - 1;
    for (let i = 1; i < width; i++) {
      const next = bytes[start++]!;
      unknown &&= next === 255;
      value = value * 256 + next;
    }
    return unknown ? end - start : value;
  }
  while (start < end) {
    const id = read(false);
    const size = read(true);
    if (size > end - start) throw unsupported();
    yield { id, start, end: start + size };
    start += size;
  }
}

export function detect(bytes: Uint8Array): string {
  const view = new DataView(bytes.buffer);
  if (bytes.length < 12) throw unsupported();
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return 'image/jpeg';
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) {
    for (let i = 8; i + 12 <= bytes.length;) {
      const size = view.getUint32(i);
      if (ascii(bytes, i + 4, 4) === 'acTL') throw unsupported();
      i += 12 + size;
    }
    return 'image/png';
  }
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    for (let i = 12; i + 8 <= bytes.length;) {
      const type = ascii(bytes, i, 4);
      const size = view.getUint32(i + 4, true);
      if (
        type === 'ANIM' ||
        type === 'ANMF' ||
        (type === 'VP8X' && (bytes[i + 8] ?? 0) & 2)
      )
        throw unsupported();
      i += 8 + size + (size % 2);
    }
    return 'image/webp';
  }
  if (ascii(bytes, 4, 4) === 'ftyp') {
    const top = [...boxes(bytes)];
    const fileType = top[0]!;
    const brands = [ascii(bytes, fileType.start, 4)];
    for (let i = fileType.start + 8; i + 4 <= fileType.end; i += 4)
      brands.push(ascii(bytes, i, 4));
    if (brands.includes('avis')) throw unsupported();
    const movie = top.find(({ type }) => type === 'moov');
    if (brands.includes('avif') && !movie) return 'image/avif';
    if (
      !movie ||
      !brands.some((brand) => /^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(brand))
    )
      throw unsupported();
    const children = (box: typeof movie) => [
      ...boxes(bytes, box.start, box.end),
    ];
    const videoTracks = children(movie)
      .filter(({ type }) => type === 'trak')
      .flatMap((track) =>
        children(track)
          .filter(({ type }) => type === 'mdia')
          .filter((media) =>
            children(media).some(
              (box) =>
                box.type === 'hdlr' &&
                ascii(bytes, box.start + 8, 4) === 'vide',
            ),
          ),
      );
    const codecs = videoTracks.flatMap((track) =>
      children(track)
        .filter(({ type }) => type === 'minf')
        .flatMap(children)
        .filter(({ type }) => type === 'stbl')
        .flatMap(children)
        .filter(({ type }) => type === 'stsd')
        .flatMap((box) =>
          [...boxes(bytes, box.start + 8, box.end)].map(({ type }) => type),
        ),
    );
    if (
      videoTracks.length &&
      codecs.length &&
      codecs.every((codec) => codec === 'avc1' || codec === 'avc3')
    )
      return 'video/mp4';
  }
  if (view.getUint32(0) === 0x1a45dfa3) {
    const root = [...ebml(bytes)];
    const header = root[0]!;
    const segment = root.find(({ id }) => id === 0x18538067);
    const children = (element: typeof header) => [
      ...ebml(bytes, element.start, element.end),
    ];
    if (
      !segment ||
      !children(header).some(
        ({ id, start, end }) =>
          id === 0x4282 &&
          end - start === 4 &&
          ascii(bytes, start, 4) === 'webm',
      )
    )
      throw unsupported();
    const tracks = children(segment).find(({ id }) => id === 0x1654ae6b);
    const video = tracks
      ? children(tracks)
          .filter(({ id }) => id === 0xae)
          .map(children)
          .filter((fields) =>
            fields.some(
              ({ id, start, end }) =>
                id === 0x83 && end - start === 1 && bytes[start] === 1,
            ),
          )
      : [];
    if (
      video.length &&
      video.every((fields) =>
        fields.some(
          ({ id, start, end }) =>
            id === 0x86 &&
            end - start === 5 &&
            ['V_VP8', 'V_VP9'].includes(ascii(bytes, start, 5)),
        ),
      )
    )
      return 'video/webm';
  }
  throw unsupported();
}

function waitForVideo(
  video: HTMLVideoElement,
  event: string,
  start: () => void,
) {
  return new Promise<void>((resolve, reject) => {
    const finish = (ok: boolean) => {
      clearTimeout(timeout);
      video.removeEventListener(event, success);
      video.removeEventListener('error', failure);
      if (ok) resolve();
      else reject(decodeError());
    };
    const success = () => finish(true);
    const failure = () => finish(false);
    const timeout = window.setTimeout(failure, 10000);
    video.addEventListener(event, success);
    video.addEventListener('error', failure);
    start();
  });
}

async function thumbnail(
  source: CanvasImageSource,
  width: number,
  height: number,
) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw decodeError();
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(decodeError())),
      'image/webp',
      0.8,
    ),
  );
}

export async function prepareBackground(file: File): Promise<Background> {
  if (file.size > 50 * MB) throw new MediaError('Video must be at most 50 MB.');
  const type = detect(new Uint8Array(await file.arrayBuffer()));
  const blob = file.slice(0, file.size, type);
  const kind = type.startsWith('image/') ? 'image' : 'video';
  const entry = {
    id: crypto.randomUUID(),
    name: file.name,
    kind,
    blob,
  } as const;
  if (kind === 'image') {
    if (file.size > 10 * MB)
      throw new MediaError('Image must be at most 10 MB.');
    const bitmap = await createImageBitmap(blob);
    try {
      if (bitmap.width * bitmap.height > 8_300_000)
        throw new MediaError('Image must be at most 8.3 megapixels.');
      return {
        ...entry,
        thumbnail: await thumbnail(bitmap, bitmap.width, bitmap.height),
      };
    } finally {
      bitmap.close();
    }
  }

  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  try {
    await waitForVideo(video, 'loadedmetadata', () => {
      video.src = url;
    });
    const { videoWidth: width, videoHeight: height, duration } = video;
    if (
      !width ||
      !height ||
      Math.max(width, height) > 3840 ||
      Math.min(width, height) > 2160
    )
      throw new MediaError('Video must be 4K UHD or smaller (3840 × 2160).');
    if (!Number.isFinite(duration) || duration <= 0 || duration > 60)
      throw new MediaError('Video must be at most 60 seconds.');
    await waitForVideo(video, 'seeked', () => {
      video.currentTime = Math.min(0.1, duration / 2);
    });
    return { ...entry, thumbnail: await thumbnail(video, width, height) };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
