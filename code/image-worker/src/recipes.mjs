const dimensions = [320, 480, 640, 1400];

export const recipes = Object.freeze({
  'live-v1': Object.freeze({
    kind: 'video',
    maxInputBytes: 30 * 1024 * 1024,
    minSeconds: 4.8,
    seconds: 15,
    width: 360,
    height: 640,
    fps: 30,
    bitrate: '700k',
    audioBitrate: '64k',
    loudness: 'I=-16:TP=-1.5:LRA=11',
  }),
  'hero-v1': Object.freeze({
    maxInputBytes: 10 * 1024 * 1024,
    maxPixels: 25_000_000,
    formats: Object.freeze([800, 1600, 3200].flatMap(size => [
      Object.freeze({ size, extension: 'jpg', mime: 'image/jpeg', quality: 90 }),
      Object.freeze({ size, extension: 'webp', mime: 'image/webp', quality: 88 }),
    ])),
  }),
  v1: Object.freeze({
    maxInputBytes: 10 * 1024 * 1024,
    maxPixels: 25_000_000,
    formats: Object.freeze([
      ...dimensions.flatMap(size => [
        Object.freeze({ size, extension: 'jpg', mime: 'image/jpeg', quality: 85 }),
        Object.freeze({ size, extension: 'webp', mime: 'image/webp', quality: 82 }),
      ]),
      Object.freeze({ size: 1280, extension: 'jpg', mime: 'image/jpeg', quality: 85 }),
    ]),
  }),
});
