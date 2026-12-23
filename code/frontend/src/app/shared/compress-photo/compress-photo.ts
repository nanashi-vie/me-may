const LONG_SIDE = 2000;
/** A long scrolled screenshot is never made narrower than this, so its text stays readable. */
const SHORT_SIDE = 900;
const QUALITY = 0.85;

/** Some devices give a photo no type: its first bytes then tell JPEG from PNG, as the server does. */
export async function withPhotoType(file: File): Promise<File> {
  if (file.type) return file;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer().catch(() => new ArrayBuffer(0)));
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  const type = starts(0xff, 0xd8, 0xff) ? 'image/jpeg' : starts(0x89, 0x50, 0x4e, 0x47) ? 'image/png' : '';
  return type ? new File([file], file.name, { type }) : file;
}

/** A lighter JPEG copy of a photo, or the photo itself when the copy is not smaller or cannot be made. */
export async function compressPhoto(file: File): Promise<File> {
  try {
    const photo = await createImageBitmap(file);
    try {
      const { width, height } = photo;
      const scale = Math.min(1, Math.max(LONG_SIDE / Math.max(width, height), SHORT_SIDE / Math.min(width, height)));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const draw = canvas.getContext('2d')!;
      draw.fillStyle = '#fff'; // JPEG has no transparency; without this it turns black.
      draw.fillRect(0, 0, canvas.width, canvas.height);
      draw.drawImage(photo, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', QUALITY));
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
    } finally {
      photo.close();
    }
  } catch {
    return file;
  }
}
