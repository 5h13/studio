// Build 11 (Studio): small canvas helpers — text that fits, rounded boxes, pictures that fit a box.
import { BODY } from './fonts.js';
export function setFont(ctx, weight, size, family = BODY) {
    ctx.font = `${weight} ${Math.round(size)}px ${family}`;
}
export function rr(ctx, x, y, w, h, r) {
    const k = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.arcTo(x + w, y, x + w, y + h, k);
    ctx.arcTo(x + w, y + h, x, y + h, k);
    ctx.arcTo(x, y + h, x, y, k);
    ctx.arcTo(x, y, x + w, y, k);
    ctx.closePath();
}
export function box(ctx, x, y, w, h, color, r = 0) {
    ctx.fillStyle = color;
    if (r) {
        rr(ctx, x, y, w, h, r);
        ctx.fill();
    }
    else
        ctx.fillRect(x, y, w, h);
}
/** Words into lines no wider than maxW (a very long word is cut). */
export function wrap(ctx, text, maxW) {
    const out = [];
    for (const para of String(text ?? '').split('\n')) {
        let line = '';
        for (const word of para.split(/\s+/).filter(Boolean)) {
            const t = line ? `${line} ${word}` : word;
            if (ctx.measureText(t).width <= maxW) {
                line = t;
                continue;
            }
            if (line)
                out.push(line);
            if (ctx.measureText(word).width <= maxW) {
                line = word;
                continue;
            }
            let part = '';
            for (const ch of word) {
                if (ctx.measureText(part + ch).width > maxW && part) {
                    out.push(part);
                    part = ch;
                }
                else
                    part += ch;
            }
            line = part;
        }
        out.push(line);
    }
    return out;
}
/** Cuts a line to maxW with "…". */
export function clip(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW)
        return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW)
        t = t.slice(0, -1);
    return t.trimEnd() + '…';
}
/** The largest size (from size down to min) at which the text fits in maxLines; the last line is cut with "…". */
export function fit(ctx, text, o) {
    const min = o.min ?? Math.round(o.size * 0.6);
    let size = o.size, lines = [];
    const words = String(text ?? '').split(/\s+/).filter(Boolean);
    for (; size >= min; size -= Math.max(1, Math.round(size * 0.04))) {
        setFont(ctx, o.weight, size, o.family);
        // Build 17: never break a word in two while a smaller size would keep it whole
        if (words.some((w) => ctx.measureText(w).width > o.maxW))
            continue;
        lines = wrap(ctx, text, o.maxW);
        if (lines.length <= o.maxLines)
            return { size, lines };
    }
    size = min;
    setFont(ctx, o.weight, size, o.family);
    lines = wrap(ctx, text, o.maxW);
    if (lines.length > o.maxLines) {
        lines = lines.slice(0, o.maxLines);
        lines[o.maxLines - 1] = clip(ctx, lines[o.maxLines - 1] + ' …', o.maxW);
    }
    return { size, lines };
}
/** Draws fitted text from the top (y = top of the first line). Returns the y below the text. */
export function text(ctx, s, x, y, o) {
    if (!s?.trim())
        return y;
    const f = fit(ctx, s, { ...o, maxLines: o.maxLines ?? 1 });
    ctx.fillStyle = o.color;
    ctx.textBaseline = 'top';
    ctx.textAlign = o.align ?? 'left';
    const lh = f.size * (o.lh ?? 1.12);
    f.lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
    ctx.textAlign = 'left';
    return y + f.lines.length * lh;
}
/** One line of text, vertically centred on cy. Returns its width. */
export function line(ctx, s, x, cy, o) {
    setFont(ctx, o.weight, o.size, o.family);
    const t = o.maxW ? clip(ctx, s, o.maxW) : s;
    ctx.fillStyle = o.color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = o.align ?? 'left';
    ctx.fillText(t, x, cy);
    ctx.textAlign = 'left';
    return ctx.measureText(t).width;
}
/** A picture inside a box, whole (contain) or filling it (cover). Build 21: `focusY` = which part is kept when the
 *  picture is cut top and bottom (0 = the top, 0.5 = the middle, 0.33 = the upper part). */
export function picture(ctx, img, x, y, w, h, mode = 'contain', pad = 0, focusY = 0.5) {
    if (!img)
        return;
    const iw = img.width, ih = img.height;
    if (!iw || !ih)
        return;
    const bw = w - pad * 2, bh = h - pad * 2;
    const s = mode === 'contain' ? Math.min(bw / iw, bh / ih) : Math.max(bw / iw, bh / ih);
    const dw = iw * s, dh = ih * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(img, x + pad + (bw - dw) / 2, y + pad + (bh - dh) * (dh > bh ? focusY : 0.5), dw, dh);
    ctx.restore();
}
/** Build 21 (audit #5): a photo filling a box. "fill" cuts it, keeping the upper part; "fit" shows it whole on a
 *  blurred, darker copy of itself; "auto" fits when the photo's shape and the box's differ by more than 15%. */
export function photoBox(ctx, img, x, y, w, h, mode = 'auto', place = 0.35) {
    if (!img || !img.width || !img.height)
        return;
    const r = (img.width / img.height) / (w / h);
    // a square photo in Portrait 4:5 loses only 10% each side, so it still fills; in Story 9:16 it is shown whole
    if (mode === 'fill' || (mode === 'auto' && r <= 1.3 && r >= 0.77)) {
        picture(ctx, img, x, y, w, h, 'cover', 0, 0.33);
        return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(blurred(img, w, h), x - w * 0.04, y - h * 0.04, w * 1.08, h * 1.08);
    ctx.fillStyle = 'rgba(8,18,28,.38)';
    ctx.fillRect(x, y, w, h);
    const s = Math.min(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * place, dw, dh);
    ctx.restore();
}
/** A soft, blurred copy of a photo at w × h: the canvas blur where the browser has it; otherwise made very small and
 *  enlarged in steps of two, which looks the same. */
function blurred(img, w, h) {
    const out = document.createElement('canvas');
    out.width = Math.max(16, Math.round(w / 2));
    out.height = Math.max(16, Math.round(h / 2));
    const oc = out.getContext('2d');
    if ('filter' in oc) {
        oc.filter = 'blur(18px)';
        if (oc.filter === 'blur(18px)') {
            picture(oc, img, -40, -40, out.width + 80, out.height + 80, 'cover');
            oc.filter = 'none';
            return out;
        }
    }
    let c = document.createElement('canvas');
    c.width = Math.max(4, Math.round(out.width / 32));
    c.height = Math.max(4, Math.round(out.height / 32));
    picture(c.getContext('2d'), img, 0, 0, c.width, c.height, 'cover');
    while (c.width * 2 < out.width) {
        const n = document.createElement('canvas');
        n.width = c.width * 2;
        n.height = c.height * 2;
        const nc = n.getContext('2d');
        nc.imageSmoothingEnabled = true;
        nc.imageSmoothingQuality = 'high';
        nc.drawImage(c, 0, 0, n.width, n.height);
        c = n;
    }
    oc.imageSmoothingEnabled = true;
    oc.imageSmoothingQuality = 'high';
    oc.drawImage(c, 0, 0, out.width, out.height);
    return out;
}
/** Build 21 (audit #4): the logo badge — a white outline, a soft shadow, a little space around the logo. `inner`
 *  draws the logo (or initials) inside the given square. */
export function badge(ctx, x, y, s, inner, innerBg = '#ffffff') {
    const r = s * 0.22, ring = Math.max(3, s * 0.07);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.32)';
    ctx.shadowBlur = s * 0.24;
    ctx.shadowOffsetY = s * 0.05;
    box(ctx, x, y, s, s, '#ffffff', r);
    ctx.restore();
    const ix = x + ring, iy = y + ring, is = s - ring * 2, ir = Math.max(2, r - ring * 0.8);
    box(ctx, ix, iy, is, is, innerBg, ir);
    ctx.save();
    rr(ctx, ix, iy, is, is, ir);
    ctx.clip();
    inner(ix, iy, is);
    ctx.restore();
}
/** Loads a picture for the canvas without "tainting" it (fetch → bitmap), or null. */
export async function loadPic(url) {
    if (!url)
        return null;
    try {
        // Build 35.1: the seller's own product photos come from /seller/img on this site, which needs the sign-in cookie;
        // other addresses (public photos, logos) are fetched without cookies as before
        const own = url.startsWith('/') || (typeof location !== 'undefined' && url.startsWith(location.origin + '/'));
        const res = await fetch(url, own ? { credentials: 'same-origin' } : { mode: 'cors', credentials: 'omit' });
        if (!res.ok)
            return null;
        return await createImageBitmap(await res.blob());
    }
    catch {
        return null;
    }
}
