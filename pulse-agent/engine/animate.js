// Build 22 (audit #6): animated Studio pictures, made on the seller's phone like the still ones (no server, no cost
// per picture). A picture is drawn frame by frame (draw(ctx, t) for t = 0 … seconds) and saved as an MP4 video
// (WebCodecs + Mediabunny — Build 27.4, replacing the retired mp4-muxer; sharp and small — for Facebook, Instagram, the front page) and / or a GIF (gifenc; plays
// anywhere as a picture — Messenger, Viber, websites; at most 720 px wide).
import { BufferTarget, EncodedAudioPacketSource, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output } from 'mediabunny';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
export const ANIM_LABEL = { slideshow: 'Entry slideshow', flip: 'Flip-through', promo: 'Promo', seasonal: 'Seasonal', announce: 'Words appear' };
export const MAX_BYTES = 5_000_000;
/** 0 → 1 between a and b (eased), 0 before, 1 after. */
export function ease(t, a, b) {
    const x = Math.min(1, Math.max(0, (t - a) / Math.max(0.0001, b - a)));
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}
/** True when this phone can make an MP4 video of this size. */
export async function canMakeVideo(w, h) {
    if (typeof window === 'undefined' || !('VideoEncoder' in window))
        return false;
    try {
        return !!(await VideoEncoder.isConfigSupported(videoConfig(w, h))).supported;
    }
    catch {
        return false;
    }
}
const videoConfig = (w, h) => ({
    codec: w * h > 921_600 ? 'avc1.640028' : 'avc1.42E01F', width: w, height: h, bitrate: w * h > 1_200_000 ? 3_000_000 : 2_200_000, framerate: 30,
});
/** Draws every frame and makes the MP4. `onProgress` gets 0 … 1. */
export async function makeVideo(draw, w, h, seconds, onProgress, music = null) {
    const fps = 30, frames = Math.round(seconds * fps);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    // Build 25 (D74): music — the track fitted to the video (looped if short, faded in and out), as AAC (or Opus)
    const codec = music ? await musicSupport() : null;
    if (music && !codec)
        throw new Error('This browser cannot add music to the video.');
    const sound = codec ? await musicBuffer(music, seconds) : null;
    // the encoders' chunks are kept, then written into the MP4 in time order (Mediabunny, fast start)
    const vids = [];
    let failed = null;
    const enc = new VideoEncoder({ output: (chunk, meta) => vids.push({ p: EncodedPacket.fromEncodedChunk(chunk), meta }), error: (e) => { failed = e; } });
    enc.configure(videoConfig(w, h));
    for (let i = 0; i < frames; i++) {
        if (failed)
            throw failed;
        draw(ctx, i / fps);
        const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1_000_000) / fps), duration: Math.round(1_000_000 / fps) });
        enc.encode(frame, { keyFrame: i % 60 === 0 });
        frame.close();
        if (enc.encodeQueueSize > 8)
            await new Promise((r) => setTimeout(r, 0));
        if (i % 5 === 0) {
            onProgress(i / frames);
            await new Promise((r) => setTimeout(r, 0));
        }
    }
    await enc.flush();
    enc.close();
    if (failed)
        throw failed;
    const auds = sound && codec ? await encodeSound(sound, codec) : [];
    if (music && !auds.length)
        throw new Error('Studio could not encode the music track.');
    const target = new BufferTarget();
    const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const vs = new EncodedVideoPacketSource('avc');
    out.addVideoTrack(vs, { frameRate: fps });
    const as = auds.length && codec ? new EncodedAudioPacketSource(codec) : null;
    if (as)
        out.addAudioTrack(as);
    await out.start();
    let a = 0;
    for (let i = 0; i < vids.length; i++) {
        while (as && a < auds.length && auds[a].p.timestamp <= vids[i].p.timestamp) {
            await as.add(auds[a].p, a === 0 ? auds[a].meta : undefined);
            a++;
        }
        await vs.add(vids[i].p, i === 0 ? vids[i].meta : undefined);
    }
    while (as && a < auds.length) {
        await as.add(auds[a].p, a === 0 ? auds[a].meta : undefined);
        a++;
    }
    await out.finalize();
    onProgress(1);
    return new Blob([target.buffer], { type: 'video/mp4' });
}
/** Draws the frames smaller (at most 720 px wide, 10 a second) and makes the GIF; smaller still if it is over 5 MB. */
export async function makeGif(draw, w, h, seconds, onProgress, maxW = 720) {
    for (const width of [maxW, 540, 420]) {
        const fps = 10, frames = Math.round(seconds * fps), s = Math.min(1, width / w), gw = Math.round(w * s), gh = Math.round(h * s);
        const full = document.createElement('canvas');
        full.width = w;
        full.height = h;
        const fc = full.getContext('2d');
        const small = document.createElement('canvas');
        small.width = gw;
        small.height = gh;
        const sc = small.getContext('2d', { willReadFrequently: true });
        sc.imageSmoothingEnabled = true;
        sc.imageSmoothingQuality = 'high';
        const gif = GIFEncoder();
        for (let i = 0; i < frames; i++) {
            draw(fc, i / fps);
            sc.drawImage(full, 0, 0, gw, gh);
            const data = sc.getImageData(0, 0, gw, gh).data;
            const palette = quantize(data, 256);
            gif.writeFrame(applyPalette(data, palette), gw, gh, { palette, delay: 1000 / fps, repeat: 0 });
            if (i % 3 === 0) {
                onProgress(i / frames);
                await new Promise((r) => setTimeout(r, 0));
            }
        }
        gif.finish();
        const blob = new Blob([new Uint8Array(gif.bytes())], { type: "image/gif" });
        if (blob.size <= MAX_BYTES || width === 420) {
            onProgress(1);
            return blob;
        }
    }
    throw new Error('The GIF could not be made.');
}
const SR = 44100;
const AAC = { codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 2, bitrate: 128_000 };
const OPUS = { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 128_000 };
/** 'aac' when this browser can put music in an MP4 the usual way (plays everywhere), 'opus' as a second choice, or
 *  null (older Safari): then videos are made without music. */
export async function musicSupport() {
    if (typeof window === 'undefined' || !('AudioEncoder' in window))
        return null;
    try {
        if ((await AudioEncoder.isConfigSupported(AAC)).supported)
            return 'aac';
    }
    catch { /* next */ }
    try {
        if ((await AudioEncoder.isConfigSupported(OPUS)).supported)
            return 'opus';
    }
    catch { /* none */ }
    return null;
}
/** The track, decoded and fitted: as long as the video, looped when shorter, faded in and out, at its volume. */
async function musicBuffer(m, seconds) {
    const data = m.file ? await m.file.arrayBuffer() : await (await fetch(m.url)).arrayBuffer();
    const rate = (await musicSupport()) === 'opus' ? 48000 : SR;
    const off = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    const buf = await off.decodeAudioData(data);
    const src = off.createBufferSource();
    src.buffer = buf;
    src.loop = buf.duration < seconds;
    const g = off.createGain(), v = Math.max(0, Math.min(1, m.volume));
    g.gain.setValueAtTime(0, 0);
    g.gain.linearRampToValueAtTime(v, 0.4);
    g.gain.setValueAtTime(v, Math.max(0.5, seconds - 1.4));
    g.gain.linearRampToValueAtTime(0, seconds);
    src.connect(g).connect(off.destination);
    src.start(0);
    return off.startRendering();
}
async function encodeSound(buf, codec) {
    const list = [];
    let failed = null;
    const enc = new AudioEncoder({ output: (chunk, meta) => list.push({ p: EncodedPacket.fromEncodedChunk(chunk), meta }), error: (e) => { failed = e; } });
    enc.configure(codec === 'aac' ? AAC : OPUS);
    const rate = buf.sampleRate, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, step = 1024;
    for (let i = 0; i < buf.length; i += step) {
        const n = Math.min(step, buf.length - i), planar = new Float32Array(n * 2);
        planar.set(L.subarray(i, i + n), 0);
        planar.set(R.subarray(i, i + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / rate) * 1_000_000), data: planar });
        enc.encode(ad);
        ad.close();
        if (failed)
            throw failed;
    }
    await enc.flush();
    enc.close();
    if (failed)
        throw failed;
    return list;
}
