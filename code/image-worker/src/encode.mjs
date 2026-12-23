import { processImage } from './processor.mjs';
import { recipes } from './recipes.mjs';
import { processVideo } from './video.mjs';

let input = '';
for await (const chunk of process.stdin) input += chunk;
try {
  const args = JSON.parse(input);
  const encodeMedia = recipes[args.recipeVersion]?.kind === 'video' ? processVideo : processImage;
  const manifest = await encodeMedia(args);
  process.stdout.write(JSON.stringify({ manifest }));
} catch (error) {
  const code = ['invalid_image', 'invalid_video', 'video_too_short', 'unknown_recipe'].includes(error.code) ? error.code : 'encode_failed';
  if (code === 'encode_failed') process.stderr.write(String(error.stack || error.message || code).slice(-4096) + '\n');
  process.stdout.write(JSON.stringify({ code }));
}
