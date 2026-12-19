import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Shrink a photo to max 1024 px wide and return JPEG base64 (no data: prefix). */
export async function toJpegBase64(uri: string, width: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  if (width > 1024) ctx.resize({ width: 1024, height: null });
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!out.base64) throw new Error('Could not read the photo');
  return out.base64;
}

const pendingDir = () => {
  const dir = new Directory(Paths.document, 'pending-photos');
  dir.create({ idempotent: true });
  return dir;
};

/** Keep a resized photo on the phone until it can be analyzed. Returns its file URI. */
export async function storePendingPhoto(id: string, base64: string): Promise<string> {
  const file = new File(pendingDir(), `${id}.jpg`);
  file.create();
  await file.write(base64, { encoding: 'base64' });
  return file.uri;
}

export async function readPhotoBase64(fileUri: string): Promise<string | null> {
  const file = new File(fileUri);
  return file.exists ? file.base64() : null;
}

export function deletePhoto(fileUri: string) {
  try {
    const file = new File(fileUri);
    if (file.exists) file.delete();
  } catch {
    // already gone
  }
}
