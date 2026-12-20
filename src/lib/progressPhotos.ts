// Progress photos: resized and kept in the app's own folder on the phone. They are never
// uploaded or backed up; deleting the app deletes them.
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export const photosSupported = true;

const dir = () => {
  const d = new Directory(Paths.document, 'progress-photos');
  d.create({ idempotent: true });
  return d;
};

/** Copy a picked photo into the app (max 1080 px wide). Returns the kept file's URI. */
export async function keepProgressPhoto(id: string, uri: string, width: number) {
  const ctx = ImageManipulator.manipulate(uri);
  if (width > 1080) ctx.resize({ width: 1080, height: null });
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  const dest = new File(dir(), `${id}.jpg`);
  await new File(out.uri).move(dest);
  return dest.uri;
}

export function removeProgressPhoto(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}
