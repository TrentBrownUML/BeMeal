const MAX_EDGE = 1600;
const MAX_BYTES = 25 * 1024 * 1024;

type DecodedImage = ImageBitmap | HTMLImageElement;

async function decode(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Safari versions without the options bag still take the <img> path.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('That photo could not be opened.'));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dimensions(image: DecodedImage): { width: number; height: number } {
  if (image instanceof HTMLImageElement) {
    return { width: image.naturalWidth, height: image.naturalHeight };
  }
  return { width: image.width, height: image.height };
}

/**
 * Downscale and re-encode to JPEG before upload. Phone cameras produce 4–12 MB
 * originals; this keeps uploads fast on cell data without visible quality loss.
 */
export async function prepareMealPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a photo.');
  }
  if (file.size > MAX_BYTES) {
    throw new Error('That photo is too large. Pick one under 25 MB.');
  }

  let image: DecodedImage;
  try {
    image = await decode(file);
  } catch {
    throw new Error('That photo format isn’t supported. Try a JPEG or PNG.');
  }

  const { width, height } = dimensions(image);
  if (!width || !height) throw new Error('That photo looks empty. Try another one.');

  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot prepare that photo.');

  // JPEG has no alpha; fill first so transparent PNGs do not go black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, targetWidth, targetHeight);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, targetWidth, targetHeight);

  if (!(image instanceof HTMLImageElement)) image.close();

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.86);
  });
  if (!blob) throw new Error('That photo could not be prepared. Try another one.');

  return new File([blob], 'meal.jpg', {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}
