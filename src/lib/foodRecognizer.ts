// Offline food recognition on the phone, using Google's AIY food classifier
// (assets/models/food_v1.tflite, Apache-2.0, about 2,000 dishes) run by
// react-native-fast-tflite.
//
// The model runtime is native code, so this works in a development build or a
// store build, but not in Expo Go. There, `recognizeFood` returns null and the app
// falls back to the cloud AI or saving the photo for later.
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import jpeg from 'jpeg-js';
import labels from '@/data/foodLabels.json';
import { centerSquare, topGuesses, type Guess } from '@/lib/guess';

const SIZE = 192; // model input: 192 x 192 RGB, uint8

type Model = { run(input: ArrayBuffer[]): Promise<ArrayBuffer[]> };
let modelPromise: Promise<Model | null> | null = null;

function loadModel(): Promise<Model | null> {
  if (!modelPromise) {
    modelPromise = (async () => {
      try {
        // Loaded lazily so the app still starts where the native runtime is missing (Expo Go).
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { loadTensorflowModel } = require('react-native-fast-tflite') as typeof import('react-native-fast-tflite');
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        return await loadTensorflowModel(require('../../assets/models/food_v1.tflite'), []);
      } catch (e) {
        console.warn('On-device food recognition unavailable:', e);
        return null;
      }
    })();
  }
  return modelPromise;
}

/** Start loading the model in the background so the first photo is faster. */
export function warmUpRecognizer() {
  void loadModel();
}

/** Whether on-device recognition can run here. */
export async function recognizerAvailable() {
  return (await loadModel()) !== null;
}

/** Center-crop and shrink a photo to 192 x 192, and return its raw RGB pixels. */
async function toModelInput(uri: string): Promise<ArrayBuffer> {
  const full = await ImageManipulator.manipulate(uri).renderAsync();
  const ctx = ImageManipulator.manipulate(uri);
  ctx.crop(centerSquare(full.width, full.height));
  ctx.resize({ width: SIZE, height: SIZE });
  const small = await ctx.renderAsync();
  const saved = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  const bytes = await new File(saved.uri).bytes();
  const img = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: false });
  if (img.width !== SIZE || img.height !== SIZE) throw new Error(`Unexpected image size ${img.width}x${img.height}`);
  return img.data.slice().buffer as ArrayBuffer; // exact-length copy: 192 * 192 * 3 bytes
}

/** Top guesses for a food photo, or null if on-device recognition isn't available. */
export async function recognizeFood(uri: string): Promise<Guess[] | null> {
  const model = await loadModel();
  if (!model) return null;
  const input = await toModelInput(uri);
  const [out] = await model.run([input]);
  return topGuesses(new Uint8Array(out), labels as string[]);
}
