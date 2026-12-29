// "Is this a wine bottle?" from the picture itself, on the phone: an ImageNet classifier (MobileNet V2,
// public/bottle-model) gives the photo's chance of being a "wine bottle" or "red wine". Water, beer,
// shampoo, a cereal box or a book score near zero. Loaded on the first scan only (3.5 MB, then cached).
import type { GraphModel } from "@tensorflow/tfjs-converter";

const WINE_BOTTLE = 908; // ImageNet "wine bottle" (the model's output 0 is "background")
const RED_WINE = 967; // ImageNet "red wine" (a glass of wine; also many red labels)
let ready: Promise<{ tf: typeof import("@tensorflow/tfjs-core"); model: GraphModel }> | null = null;

function load() {
  ready ??= (async () => {
    const [tf, conv] = await Promise.all([
      import("@tensorflow/tfjs-core"), import("@tensorflow/tfjs-converter"),
      import("@tensorflow/tfjs-backend-webgl"), import("@tensorflow/tfjs-backend-cpu"),
    ]);
    // The phone's graphics chip when it can, else plain JavaScript (slower, a second or two).
    if (!(await tf.setBackend("webgl").catch(() => false))) await tf.setBackend("cpu");
    await tf.ready();
    const model = await conv.loadGraphModel(`${import.meta.env.BASE_URL}bottle-model/model.json`);
    return { tf, model };
  })();
  ready.catch(() => { ready = null; }); // try again next time (e.g. offline the first time)
  return ready;
}

/** Load the check now (the camera has opened), so the first photo doesn't wait for it. */
export function warmBottleCheck() {
  load().catch(() => {});
}

/** The photo's chance (0-1) of showing wine; null when the check could not run. */
export async function winePicture(photo: Blob): Promise<number | null> {
  try {
    const { tf, model } = await load();
    const bmp = await createImageBitmap(photo);
    // The middle square, at 224 × 224, as the model was trained.
    const side = Math.min(bmp.width, bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 224;
    canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 224, 224);
    bmp.close();
    const p = tf.tidy(() => {
      const x = tf.expandDims(tf.sub(tf.div(tf.cast(tf.browser.fromPixels(canvas), "float32"), 127.5), 1), 0);
      const y = model.predict(x) as import("@tensorflow/tfjs-core").Tensor;
      return tf.softmax(y).dataSync();
    });
    return p[WINE_BOTTLE] + p[RED_WINE];
  } catch {
    return null;
  }
}
