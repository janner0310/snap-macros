// The web version of photos.ts. It draws the photo straight at its final size, because iPhones
// can't draw their own full-size photos (24 MP and up) on a web page.
const MAX_WIDTH = 1024;

/** Shrink a photo to max 1024 px wide and return JPEG base64 (no data: prefix). */
export async function toJpegBase64(uri: string, _width: number): Promise<string> {
  const img = new Image();
  img.src = uri;
  await img.decode();
  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not read the photo');
  ctx.fillStyle = '#fff'; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const base64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
  if (!base64) throw new Error('Could not read the photo');
  return base64;
}

// Photos can't be kept for later in a browser; photo.tsx doesn't offer it there.
export async function storePendingPhoto(_id: string, _base64: string): Promise<string> {
  throw new Error('Not available in the web version');
}

export async function readPhotoBase64(_fileUri: string): Promise<string | null> {
  return null;
}

export function deletePhoto(_fileUri: string) {}
