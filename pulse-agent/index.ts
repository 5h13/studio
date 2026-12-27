/** Pulse's local Studio creator. Rendering uses the Shops Studio canvas engine, not an AI service. */
import { cp, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage } from './browser.js';

export interface StudioJob {
  type: 'Image' | 'Video'; layout: 'product' | 'notice' | 'app';
  motion?: 'still' | 'gif';
  title: string; body: string; kicker: string; cta: string;
  brand: string; contact: string; color: string; logoPath: string | null;
  musicPath?: string | null; musicVolume?: number;
  photos: string[]; specs: { label: string; value: string }[];
  profile: string; width: number; height: number;
}
const mime: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
async function uri(p: string) {
  const kind = mime[extname(p).toLowerCase()];
  if (!kind) throw new Error('Local Studio needs a JPG, PNG or WebP source image.');
  return `data:${kind};base64,${(await readFile(p)).toString('base64')}`;
}
async function musicUri(p: string) {
  const kind: Record<string, string> = { '.wav':'audio/wav', '.mp3':'audio/mpeg', '.m4a':'audio/mp4', '.ogg':'audio/ogg' };
  const type = kind[extname(p).toLowerCase()];
  if (!type) throw new Error('Studio music must be WAV, MP3, M4A or OGG.');
  const data = await readFile(p);
  if (!data.length || data.length > 15 * 1024 * 1024) throw new Error('Studio music must be between 1 byte and 15 MB.');
  return `data:${type};base64,${data.toString('base64')}`;
}
export async function renderStudio(job: StudioJob, dir: string) {
  if (!job.title.trim() || job.title.length > (job.layout === 'app' ? 160 : 65)) throw new Error(job.layout === 'app' ? 'App headline must be 160 characters or fewer.' : 'Local Studio needs a headline of at most 65 characters.');
  if (job.layout === 'app' && (job.type !== 'Image' || job.motion === 'gif' || job.photos.length !== 1)) throw new Error('An app card needs one verified screenshot and a still image.');
  if (job.layout === 'product' && !job.photos.length) throw new Error('Local Studio needs a real product photo for this product post.');
  if (job.layout === 'product' && (job.specs.length > 5 || job.specs.some(s => `${s.label} ${s.value}`.length > 55))) throw new Error('Product specifications do not fit the Studio layout; shorten them before rendering.');
  if (job.layout === 'notice' && !job.body.trim()) throw new Error('Local Studio needs the actual announcement or tips text.');
  const root = dirname(fileURLToPath(import.meta.url));
  await cp(join(root, 'engine'), join(dir, 'engine'), { recursive: true });
  await cp(join(root, 'render.html'), join(dir, 'render.html'));
  const data = { ...job, photos: await Promise.all(job.photos.slice(0, 3).map(uri)), logo: job.logoPath ? await uri(job.logoPath) : null,
    music: job.type === 'Video' && job.musicPath ? await musicUri(job.musicPath) : null };
  await writeFile(join(dir, 'job.js'), `window.STUDIO_JOB=${JSON.stringify(data).replace(/</g, '\\u003c')};`, 'utf8');
  const shot = await renderPage(join(dir, 'render.html'), { mode: 'binary', timeoutMs: job.type === 'Video' || job.motion === 'gif' ? 180_000 : 45_000 });
  return { data: shot.png, width: Number(shot.info.width), height: Number(shot.info.height), durationMs: job.type === 'Video' ? 10_000 : null,
    mimeType: job.type === 'Video' ? 'video/mp4' : job.motion === 'gif' ? 'image/gif' : 'image/png' };
}
