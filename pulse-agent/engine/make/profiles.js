// Build 34 (N28, D120, sheet 30): the Studio by product. One shared "Make" runner (MakeStudio.tsx) and a profile
// for each kind of business. Every profile has a locked layout for a Post (4:5), a Story (9:16) and a 10-second video
// in 3 scenes; the seller only changes the words and picks the photo. The looks (warm tone, vignette, gradient,
// shadow) are drawn on the phone — no AI, no cost.
import { box, line, rr, setFont, text } from '../draw.js';
import { headFamily } from '../fonts.js';
export const LOOK_LABEL = { warm: 'Warm tone', vignette: 'Vignette', gradient: 'Gradient', shadow: 'Shadow' };
export const SIZE = { post: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 } };
export const VIDEO = { w: 720, h: 1280, seconds: 10 };
// ------------------------------------------------------------------------------------------------ helpers --
const peso = (n) => (n == null || !Number.isFinite(n) ? '' : `₱${Number(n).toLocaleString('en-PH', { maximumFractionDigits: 2 })}`);
const cm = (n) => (n == null ? '' : Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(1));
const join = (a, s = ' · ') => a.filter((x) => !!x && !!String(x).trim()).join(s);
const specLines = (d, n) => d.slice(0, n).map((s) => `${s.label}: ${s.value}`).join('\n');
export const parseDetails = (t) => t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(':');
    return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : { label: '', value: l };
}).filter((d) => d.value); // a line left blank ("Bedrooms:") is not drawn
const HF = (c) => headFamily(c.b.font);
const easeOut = (p) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);
const seg = (p, a, b) => easeOut((p - a) / (b - a));
export function inkOn(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m)
        return '#ffffff';
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#111111' : '#ffffff';
}
function mix(hex, to, k) {
    const p = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h) ?? [, '0e6e63']; return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)); };
    const a = p(hex), b = p(to);
    return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}
/** A photo in a box with the chosen looks. cover (default) or contain; zoom from the middle; rounded corners. */
export function shot(ctx, pic, x, y, w, h, lk, o = {}) {
    const r = o.r ?? 0;
    if (lk.shadow && o.shadow !== false) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.38)';
        ctx.shadowBlur = 46;
        ctx.shadowOffsetY = 20;
        box(ctx, x, y, w, h, o.bg ?? '#ffffff', r);
        ctx.restore();
    }
    ctx.save();
    rr(ctx, x, y, w, h, r);
    ctx.clip();
    if (o.bg) {
        ctx.fillStyle = o.bg;
        ctx.fillRect(x, y, w, h);
    }
    if (!pic || !pic.width) {
        ctx.fillStyle = '#d9dcd8';
        ctx.fillRect(x, y, w, h);
        line(ctx, 'Add a photo', x + w / 2, y + h / 2, { weight: 700, size: 38, color: '#7a807a', align: 'center' });
    }
    else {
        const z = 1;
        const s = Math.min(w / pic.width, h / pic.height) * z;
        const dw = pic.width * s, dh = pic.height * s;
        ctx.drawImage(pic, x + (w - dw) * (dw > w ? o.fx ?? 0.5 : 0.5), y + (h - dh) * (dh > h ? o.fy ?? 0.5 : 0.5), dw, dh);
    }
    if (lk.warm) {
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = 'rgba(255,140,40,0.42)';
        ctx.fillRect(x, y, w, h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(255,175,95,0.07)';
        ctx.fillRect(x, y, w, h);
    }
    if (lk.vignette) {
        const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.32, x + w / 2, y + h / 2, Math.hypot(w, h) / 2);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
    }
    if (lk.gradient) {
        const g = ctx.createLinearGradient(0, y + h * 0.4, 0, y + h);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
}
/** A dark fade for text over a photo (always on where the layout needs it). */
function fade(ctx, x, y0, w, y1, a = 0.78, up = false) {
    const g = ctx.createLinearGradient(0, up ? y1 : y0, 0, up ? y0 : y1);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, w, y1 - y0);
}
/** A pill; returns its width. align: where x is. */
function pill(ctx, s, x, cy, o) {
    if (!s.trim())
        return 0;
    const size = o.size ?? 34;
    setFont(ctx, o.weight ?? 800, size, o.family);
    const w = Math.min(980, ctx.measureText(s).width + size * 1.4), h = size * 1.9;
    const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    box(ctx, x0, cy - h / 2, w, h, o.bg, h / 2);
    line(ctx, s, x0 + w / 2, cy + 1, { weight: o.weight ?? 800, size, family: o.family, color: o.fg, align: 'center', maxW: w - size });
    return w;
}
/** Chips that wrap; returns the y below them. */
function chips(ctx, list, x, y, maxW, o) {
    const size = o.size ?? 30, h = size * 1.8, gap = 14;
    setFont(ctx, 700, size);
    const rows = [[]];
    let used = 0;
    for (const s of list.filter((v) => v.trim()).slice(0, 6)) {
        const w = Math.min(maxW, ctx.measureText(s).width + size * 1.2);
        if (used && used + gap + w > maxW) {
            rows.push([]);
            used = 0;
        }
        rows[rows.length - 1].push({ s, w });
        used += (used ? gap : 0) + w;
    }
    let yy = y;
    for (const r of rows) {
        if (!r.length)
            continue;
        const tot = r.reduce((a, c) => a + c.w, 0) + gap * (r.length - 1);
        let xx = o.align === 'center' ? x + (maxW - tot) / 2 : x;
        for (const c of r) {
            box(ctx, xx, yy, c.w, h, o.bg, h / 2);
            line(ctx, c.s, xx + c.w / 2, yy + h / 2 + 1, { weight: 700, size, color: o.fg, align: 'center', maxW: c.w - size * 0.6 });
            xx += c.w + gap;
        }
        yy += h + gap;
    }
    return yy;
}
/** "Label  value" rows with a hairline; returns the y below. */
function rows(ctx, d, x, y, w, o) {
    const size = o.size ?? 32, h = size * 2;
    let yy = y;
    d.slice(0, o.n ?? 4).forEach((s, i) => {
        const a = o.reveal == null ? 1 : Math.max(0, Math.min(1, o.reveal * (o.n ?? 4) - i));
        if (a <= 0)
            return;
        ctx.save();
        ctx.globalAlpha *= a;
        if (o.zebra && i % 2 === 0)
            box(ctx, x - 16, yy, w + 32, h, o.zebra, 10);
        if (s.label) {
            line(ctx, s.label, x, yy + h / 2, { weight: 600, size: size * 0.9, color: o.soft, maxW: w * 0.45 });
            line(ctx, s.value, x + w, yy + h / 2, { weight: 800, size, color: o.fg, align: 'right', maxW: w * 0.53 });
        }
        else
            line(ctx, s.value, x, yy + h / 2, { weight: 700, size, color: o.fg, maxW: w });
        if (!o.zebra) {
            ctx.fillStyle = o.soft;
            ctx.globalAlpha *= 0.25;
            ctx.fillRect(x, yy + h - 2, w, 2);
        }
        ctx.restore();
        yy += h;
    });
    return yy;
}
/** ✓ list; returns the y below. */
function checks(ctx, list, x, y, w, o) {
    const size = o.size ?? 34, h = size * 1.7;
    let yy = y;
    list.filter((s) => s.trim()).slice(0, o.n ?? 4).forEach((s, i) => {
        const a = o.reveal == null ? 1 : Math.max(0, Math.min(1, o.reveal * (o.n ?? 4) - i));
        if (a <= 0)
            return;
        ctx.save();
        ctx.globalAlpha *= a;
        line(ctx, '✓', x, yy + h / 2, { weight: 900, size, color: o.tick });
        line(ctx, s, x + size * 1.3, yy + h / 2, { weight: 600, size, color: o.fg, maxW: w - size * 1.3 });
        ctx.restore();
        yy += h;
    });
    return yy;
}
/** The brand line at the bottom: logo, name, address. */
function foot(ctx, c, W, H, fg, h = 120) {
    const prominent = !!c.b.prominent, cy = H - h / 2, s = prominent ? 96 : 64;
    let x = 60;
    if (c.b.logo) {
        const k = Math.min(s / c.b.logo.width, s / c.b.logo.height);
        ctx.drawImage(c.b.logo, x + (s - c.b.logo.width * k) / 2, cy - s / 2 + (s - c.b.logo.height * k) / 2, c.b.logo.width * k, c.b.logo.height * k);
        x += s + 18;
    }
    text(ctx, c.b.name, x, cy - (prominent ? 48 : 32), { weight: 800, size: prominent ? 44 : 28, min: prominent ? 30 : 24, color: fg, maxW: W * (prominent ? 0.68 : 0.50) - x, maxLines: 2 });
    line(ctx, c.b.link.replace(/^https?:\/\//, '').replace(/\/$/, ''), W - 60, cy, { weight: 600, size: prominent ? 30 : 26, color: fg, align: 'right', maxW: W * (prominent ? 0.26 : 0.40) });
}
const bits = (t) => parseDetails(t);
const vals = (t) => parseDetails(t).map((d) => (d.label ? `${d.label} ${d.value}` : d.value));
const valsOnly = (t) => parseDetails(t).map((d) => d.value);
/** Scene 1 for most kinds: the photo fills the screen and slowly zooms; the kicker and title rise in. */
const sceneHero = (ctx, c, W, H, p) => {
    // Build 35.21 (owner, 20 Nov: "the first frame is zoomed extremely large"): a square or wide photo filled into the
    // 9:16 frame lost most of the item. Only tall photos fill the frame now; others show whole above the title, on a
    // soft blurred copy of themselves, with a gentle push-in.
    const pic = c.pics[0];
    if (pic && pic.width && pic.height / pic.width >= 1.45)
        shot(ctx, pic, 0, 0, W, H, c.looks, { zoom: 1 + 0.12 * p, shadow: false });
    else {
        ctx.save();
        ctx.filter = 'blur(48px) brightness(0.72)';
        shot(ctx, pic, -80, -80, W + 160, H + 160, { ...c.looks, vignette: false, gradient: false }, { zoom: 1.1, shadow: false });
        ctx.restore();
        ctx.filter = 'none';
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(0, 0, W, H); // where canvas blur isn't supported, still a calm backdrop
        shot(ctx, pic, 60, 150, W - 120, H - 720, c.looks, { contain: true, zoom: 1 + 0.05 * p, shadow: false });
    }
    fade(ctx, 0, H * 0.5, W, H, 0.8);
    ctx.save();
    ctx.globalAlpha = seg(p, 0.1, 0.45);
    const dy = (1 - seg(p, 0.1, 0.45)) * 40;
    pill(ctx, c.w.kicker, 70, H - 470 + dy, { bg: c.b.color, fg: inkOn(c.b.color), size: 32, align: 'left' });
    text(ctx, c.w.title, 70, H - 400 + dy, { weight: 900, size: 96, min: 56, family: HF(c), maxW: W - 140, maxLines: 3, color: '#fff', lh: 1.02 });
    ctx.restore();
    foot(ctx, c, W, H, '#ffffff');
};
// ------------------------------------------------------------------------------------------------ profiles --
const L = (o) => ({ kicker: '', title: 'Title', line: '', price: '', details: '', cta: 'Button', ...o });
const art = {
    key: 'art', label: 'Art', icon: '🖼', note: 'Paintings, prints, photos — the work in a mat, true to its colours.', from: 'e',
    labels: L({ kicker: 'Small line on top', title: 'Title of the work', line: 'Artist · medium · year', price: 'Price', details: 'Size and edition (one per line)', cta: 'Button' }),
    words: (i) => ({
        kicker: i.art?.status === 'sold' ? 'Sold' : i.art?.series ? i.art.series : i.art?.edition ? i.art.edition : 'Original artwork', title: i.title,
        line: join([i.art?.artist, i.art?.medium, i.art?.year ? String(i.art.year) : '']) || i.sub,
        price: i.art?.price != null ? peso(i.art.price) : 'Price on request',
        details: join([i.art?.w && i.art?.h ? `${cm(i.art.w)} × ${cm(i.art.h)} cm` : '', i.details[0] ? `${i.details[0].label}: ${i.details[0].value}` : ''], '\n'),
        cta: 'Inquire about this work',
    }),
    card: (ctx, c, W, H) => {
        box(ctx, 0, 0, W, H, '#f2eee7');
        const top = 90, mh = H - (H > 1500 ? 860 : 560);
        box(ctx, 110, top, W - 220, mh, '#ffffff');
        ctx.strokeStyle = '#1b1b1b';
        ctx.lineWidth = 6;
        ctx.strokeRect(110, top, W - 220, mh);
        shot(ctx, c.pics[0], 170, top + 60, W - 340, mh - 120, c.looks, { contain: true, bg: '#ffffff', shadow: false });
        let y = top + mh + 56;
        line(ctx, c.w.kicker.toUpperCase(), W / 2, y, { weight: 700, size: 26, color: '#8a7f70', align: 'center', maxW: W - 200 });
        y += 34;
        y = text(ctx, c.w.title, W / 2, y, { weight: 800, size: 64, min: 40, family: HF(c), maxW: W - 200, maxLines: 2, color: '#1b1b1b', align: 'center' }) + 8;
        y = text(ctx, c.w.line, W / 2, y, { weight: 500, size: 32, maxW: W - 200, maxLines: 2, color: '#4a4a4a', align: 'center' }) + 6;
        y = text(ctx, vals(c.w.details).join('  ·  '), W / 2, y, { weight: 600, size: 30, maxW: W - 200, maxLines: 2, color: '#4a4a4a', align: 'center' }) + 26;
        if (H > 1500) {
            y = text(ctx, c.w.price, W / 2, y, { weight: 800, size: 46, maxW: W - 200, color: '#1b1b1b', align: 'center' }) + 30;
            pill(ctx, c.w.cta, W / 2, y + 30, { bg: '#1b1b1b', fg: '#fff', size: 32, align: 'center' });
        }
        else
            line(ctx, join([c.w.price, c.w.cta], '  —  '), W / 2, y + 10, { weight: 800, size: 34, color: '#1b1b1b', align: 'center', maxW: W - 160 });
        foot(ctx, c, W, H, '#1b1b1b');
    },
    scene1: (ctx, c, W, H, p) => {
        box(ctx, 0, 0, W, H, '#f2eee7');
        const k = 0.9 + 0.1 * easeOut(p), w = (W - 160) * k, h = H * 0.62 * k;
        shot(ctx, c.pics[0], (W - w) / 2, 220 + (H * 0.62 - h) / 2, w, h, { ...c.looks, shadow: true }, { contain: true, bg: '#f2eee7', shadow: false });
        ctx.save();
        ctx.globalAlpha = seg(p, 0.3, 0.7);
        text(ctx, c.w.title, W / 2, H - 520, { weight: 800, size: 76, min: 44, family: HF(c), maxW: W - 160, maxLines: 2, color: '#1b1b1b', align: 'center' });
        text(ctx, c.w.line, W / 2, H - 330, { weight: 500, size: 36, maxW: W - 160, maxLines: 2, color: '#4a4a4a', align: 'center' });
        ctx.restore();
        foot(ctx, c, W, H, '#1b1b1b');
    },
    scene2: (ctx, c, W, H, p) => {
        shot(ctx, c.pics[1] ?? c.pics[0], 0, 0, W, H, c.looks, { zoom: 1.7 + 0.25 * p, shadow: false });
        fade(ctx, 0, H * 0.62, W, H, 0.75);
        ctx.save();
        ctx.globalAlpha = seg(p, 0.15, 0.5);
        line(ctx, 'DETAIL', 70, H - 380, { weight: 800, size: 30, color: '#ffffffcc' });
        text(ctx, vals(c.w.details).join('  ·  ') || c.w.line, 70, H - 330, { weight: 700, size: 46, maxW: W - 140, maxLines: 3, color: '#fff' });
        ctx.restore();
        foot(ctx, c, W, H, '#ffffff');
    },
};
const sculpture = {
    key: 'sculpture', label: 'Sculpture & 3D', icon: '🗿', note: 'Spotlit on dark, every angle, height × width × depth.', from: 'e',
    labels: L({ kicker: 'Small line on top', title: 'Title of the work', line: 'Artist · medium · year', price: 'Price', details: 'Size (H × W × D) and more', cta: 'Button' }),
    words: (i) => ({
        kicker: i.art?.status === 'sold' ? 'Sold' : i.art?.series || 'Sculpture', title: i.title,
        line: join([i.art?.artist, i.art?.medium, i.art?.year ? String(i.art.year) : '']) || i.sub,
        price: i.art?.price != null ? peso(i.art.price) : 'Price on request',
        details: join([i.art?.h && i.art?.w ? `H × W × D: ${cm(i.art.h)} × ${cm(i.art.w)}${i.art.d ? ` × ${cm(i.art.d)}` : ''} cm` : '', i.art?.edition ? `Edition: ${i.art.edition}` : ''], '\n'),
        cta: 'Inquire about this work',
    }),
    card: (ctx, c, W, H) => {
        box(ctx, 0, 0, W, H, '#101010');
        const g = ctx.createRadialGradient(W / 2, H * 0.3, 40, W / 2, H * 0.34, W * 0.75);
        g.addColorStop(0, '#3a3631');
        g.addColorStop(1, '#101010');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const ph = H - (H > 1500 ? 900 : 640), hasThumbs = !!(c.pics[1] || c.pics[2]);
        shot(ctx, c.pics[0], 90, 70, W - 180, ph, c.looks, { contain: true, shadow: false });
        let y = 70 + ph + 30;
        if (hasThumbs) {
            const t = 150;
            [c.pics[0], c.pics[1], c.pics[2]].filter(Boolean).forEach((pc, i, a) => shot(ctx, pc, W / 2 - (a.length * (t + 16)) / 2 + i * (t + 16), y, t, t, { ...c.looks, shadow: false }, { r: 14, bg: '#1d1d1d' }));
            y += t + 36;
        }
        line(ctx, c.w.kicker.toUpperCase(), W / 2, y, { weight: 700, size: 26, color: '#c8b98f', align: 'center' });
        y += 32;
        y = text(ctx, c.w.title, W / 2, y, { weight: 800, size: 62, min: 40, family: HF(c), maxW: W - 180, maxLines: 2, color: '#fff', align: 'center' }) + 6;
        y = text(ctx, c.w.line, W / 2, y, { weight: 500, size: 30, maxW: W - 180, maxLines: 1, color: '#d4d4d4', align: 'center' }) + 14;
        y = text(ctx, valsOnly(c.w.details)[0] ?? '', W / 2, y, { weight: 800, size: 38, maxW: W - 160, color: '#f3d36b', align: 'center' }) + 22;
        line(ctx, join([c.w.price, c.w.cta], '  —  '), W / 2, y + 10, { weight: 700, size: 32, color: '#fff', align: 'center', maxW: W - 160 });
        foot(ctx, c, W, H, '#ffffff');
    },
    scene2: (ctx, c, W, H, p) => {
        box(ctx, 0, 0, W, H, '#101010');
        const g = ctx.createRadialGradient(W / 2, H * 0.36, 40, W / 2, H * 0.4, W * 0.8);
        g.addColorStop(0, '#3a3631');
        g.addColorStop(1, '#101010');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const pc = c.pics[1] ?? c.pics[0], dx = (1 - easeOut(p)) * 120;
        shot(ctx, pc, 80 + dx, 160, W - 160, H * 0.62, c.looks, { contain: true, shadow: false, zoom: c.pics[1] ? 1 : 1.25 });
        ctx.save();
        ctx.globalAlpha = seg(p, 0.2, 0.55);
        line(ctx, c.pics[1] ? 'ANOTHER ANGLE' : 'UP CLOSE', W / 2, H - 470, { weight: 800, size: 30, color: '#c8b98f', align: 'center' });
        text(ctx, valsOnly(c.w.details)[0] ?? c.w.title, W / 2, H - 420, { weight: 800, size: 52, maxW: W - 140, maxLines: 2, color: '#f3d36b', align: 'center' });
        ctx.restore();
        foot(ctx, c, W, H, '#ffffff');
    },
};
const property = {
    key: 'property', label: 'Properties', icon: '🏠', note: 'Price first, then bedrooms, bathrooms and floor area.', from: 'p',
    labels: L({ kicker: 'For sale / For rent', title: 'Property name', line: 'Location', price: 'Price', details: 'Features (one per line: Bedrooms: 3)', cta: 'Button' }),
    words: (i) => ({ kicker: /rent/i.test(`${i.unit} ${i.cat} ${i.sub}`) ? 'For rent' : 'For sale', title: i.title, line: i.sub || i.cat, price: i.price != null ? `${peso(i.price)}${i.unit && !/each/i.test(i.unit) ? ` / ${i.unit}` : ''}` : 'Ask for the price',
        details: specLines(i.details, 4) || 'Bedrooms: \nBathrooms: \nFloor area: ', cta: 'Schedule a viewing' }),
    card: (ctx, c, W, H) => {
        const ph = Math.round(H * 0.56), ink = inkOn(c.b.color);
        box(ctx, 0, 0, W, H, c.b.color);
        shot(ctx, c.pics[0], 0, 0, W, ph, c.looks, { shadow: false });
        pill(ctx, c.w.kicker.toUpperCase(), 60, 80, { bg: '#ffffff', fg: '#111', size: 30 });
        let y = ph + 44;
        y = text(ctx, c.w.price, 60, y, { weight: 900, size: 82, min: 50, family: HF(c), maxW: W - 120, color: ink }) + 8;
        y = text(ctx, c.w.title, 60, y, { weight: 800, size: 44, maxW: W - 120, maxLines: 2, color: ink }) + 2;
        y = text(ctx, c.w.line ? `📍 ${c.w.line}` : '', 60, y, { weight: 600, size: 32, maxW: W - 120, maxLines: 1, color: ink }) + 22;
        y = chips(ctx, valsOnly(c.w.details).filter((v) => v.trim()).length ? vals(c.w.details) : [], 60, y, W - 120, { bg: ink === '#ffffff' ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.08)', fg: ink, size: 30 });
        if (H > 1500)
            pill(ctx, c.w.cta, 60, y + 50, { bg: '#ffffff', fg: '#111', size: 34 });
        foot(ctx, c, W, H, ink);
    },
    scene2: (ctx, c, W, H, p) => {
        shot(ctx, c.pics[1] ?? c.pics[0], 0, 0, W, H, c.looks, { zoom: 1.08 - 0.08 * p, fx: c.pics[1] ? 0.5 : 0.2, shadow: false });
        fade(ctx, 0, H * 0.45, W, H, 0.85);
        ctx.save();
        ctx.globalAlpha = seg(p, 0.05, 0.4);
        text(ctx, c.w.price, 70, H - 640, { weight: 900, size: 86, min: 50, family: HF(c), maxW: W - 140, color: '#fff' });
        ctx.restore();
        const list = vals(c.w.details);
        list.slice(0, 4).forEach((s, i) => { const a = seg(p, 0.25 + i * 0.12, 0.45 + i * 0.12); if (a <= 0)
            return; ctx.save(); ctx.globalAlpha = a; pill(ctx, s, 70, H - 480 + i * 84, { bg: c.b.color, fg: inkOn(c.b.color), size: 32 }); ctx.restore(); });
        foot(ctx, c, W, H, '#ffffff');
    },
};
const resort = {
    key: 'resort', label: 'Resorts & hotels', icon: '🏝', note: 'Full photo, rate per night, what’s included.', from: 'p',
    labels: L({ kicker: 'Small line on top', title: 'Room or package', line: 'Short line', price: 'Rate', details: 'Included (one per line)', cta: 'Button' }),
    words: (i) => ({ kicker: i.stay ? i.stay.replace(/^\w/, (x) => x.toUpperCase()) : 'Stay with us', title: i.title, line: i.guests ? `Good for up to ${i.guests} guests` : i.sub,
        price: i.price != null ? `from ${peso(i.price)} / ${i.unit && !/each/i.test(i.unit) ? i.unit.replace(/^per\s+/i, '') : 'night'}` : '',
        details: (i.inclusions.length ? i.inclusions : ['Breakfast for two', 'Free Wi-Fi', 'Pool access']).slice(0, 4).join('\n'), cta: 'Book your dates' }),
    card: (ctx, c, W, H) => {
        shot(ctx, c.pics[0], 0, 0, W, H, c.looks, { shadow: false });
        fade(ctx, 0, 0, W, 260, 0.45, true);
        fade(ctx, 0, H * 0.38, W, H, 0.86);
        pill(ctx, c.w.kicker, 60, 90, { bg: 'rgba(255,255,255,.92)', fg: '#111', size: 30 });
        const n = Math.min(4, valsOnly(c.w.details).length);
        let y = H - 200 - n * 58 - (H > 1500 ? 300 : 230);
        y = text(ctx, c.w.title, 60, y, { weight: 900, size: 88, min: 52, family: HF(c), maxW: W - 120, maxLines: 2, color: '#fff', lh: 1.02 }) + 4;
        y = text(ctx, c.w.line, 60, y, { weight: 600, size: 32, maxW: W - 120, maxLines: 1, color: '#ffffffd9' }) + 18;
        y = checks(ctx, valsOnly(c.w.details), 60, y, W - 120, { fg: '#fff', tick: '#7fe0cf', size: 32, n: 4 }) + 14;
        const pw = pill(ctx, c.w.price, 60, y + 30, { bg: c.b.color, fg: inkOn(c.b.color), size: 34 });
        if (H > 1500)
            pill(ctx, c.w.cta, pw ? 60 : 60, y + 140, { bg: '#ffffff', fg: '#111', size: 32 });
        foot(ctx, c, W, H, '#ffffff');
    },
    scene2: (ctx, c, W, H, p) => {
        shot(ctx, c.pics[1] ?? c.pics[0], 0, 0, W, H, c.looks, { zoom: 1.15, fx: 0.2 + 0.6 * p, shadow: false });
        fade(ctx, 0, H * 0.35, W, H, 0.85);
        line(ctx, 'INCLUDED', 70, H - 720, { weight: 800, size: 30, color: '#7fe0cf' });
        checks(ctx, valsOnly(c.w.details), 70, H - 680, W - 140, { fg: '#fff', tick: '#7fe0cf', size: 44, n: 4, reveal: easeOut(p * 1.3) });
        foot(ctx, c, W, H, '#ffffff');
    },
};
const retail = {
    key: 'retail', label: 'Cafés & shops', icon: '☕', note: 'The product big on your colour, with a price burst.', from: 'p',
    labels: L({ kicker: 'Small line on top', title: 'Product name', line: 'Short line', price: 'Price', details: 'Tags (one per line)', cta: 'Button' }),
    words: (i) => ({ kicker: i.cat || 'New', title: i.title, line: i.sub || (i.details[0] ? `${i.details[0].label}: ${i.details[0].value}` : ''), price: peso(i.price),
        details: ['Order on chat', 'Pick-up or delivery'].join('\n'), cta: 'Order now' }),
    card: (ctx, c, W, H) => {
        const ink = inkOn(c.b.color);
        box(ctx, 0, 0, W, H, c.b.color);
        const R = H > 1500 ? 440 : 380, cx = W / 2, cy = H > 1500 ? 700 : 540;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R + 40, 0, Math.PI * 2);
        ctx.fillStyle = mix(c.b.color, '#ffffff', 0.18);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx - R, cy - R, R * 2, R * 2);
        ctx.clip();
        shot(ctx, c.pics[0], cx - R, cy - R, R * 2, R * 2, { ...c.looks, shadow: false });
        ctx.restore();
        if (c.w.price.trim())
            burst(ctx, c, cx + R * 0.72, cy - R * 0.72, 130, 1);
        line(ctx, c.w.kicker.toUpperCase(), 60, 90, { weight: 800, size: 30, color: ink, maxW: W - 120 });
        let y = cy + R + 70;
        y = text(ctx, c.w.title, W / 2, y, { weight: 900, size: 84, min: 48, family: HF(c), maxW: W - 120, maxLines: 2, color: ink, align: 'center', lh: 1.02 }) + 6;
        y = text(ctx, c.w.line, W / 2, y, { weight: 600, size: 32, maxW: W - 120, maxLines: 1, color: ink, align: 'center' }) + 18;
        if (H > 1500) {
            y = chips(ctx, valsOnly(c.w.details), 60, y, W - 120, { bg: ink === '#ffffff' ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.08)', fg: ink, align: 'center' }) + 20;
            pill(ctx, c.w.cta, W / 2, y + 30, { bg: '#ffffff', fg: '#111', size: 36, align: 'center' });
        }
        else
            pill(ctx, c.w.cta, W / 2, y + 30, { bg: '#ffffff', fg: '#111', size: 32, align: 'center' });
        foot(ctx, c, W, H, ink);
    },
    scene2: (ctx, c, W, H, p) => {
        const ink = inkOn(c.b.color);
        box(ctx, 0, 0, W, H, c.b.color);
        shot(ctx, c.pics[1] ?? c.pics[0], 0, 0, W, H * 0.62, c.looks, { zoom: 1.05 + 0.1 * p, shadow: false });
        const k = p < 0.15 ? 0 : p < 0.35 ? easeOut((p - 0.15) / 0.2) * 1.15 : 1.15 - 0.15 * seg(p, 0.35, 0.5);
        if (k > 0 && c.w.price.trim())
            burst(ctx, c, W / 2, H * 0.62, 190, k);
        ctx.save();
        ctx.globalAlpha = seg(p, 0.4, 0.7);
        chips(ctx, valsOnly(c.w.details), 60, H * 0.62 + 240, W - 120, { bg: ink === '#ffffff' ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.08)', fg: ink, size: 36, align: 'center' });
        ctx.restore();
        foot(ctx, c, W, H, ink);
    },
};
/** A starburst with the price. */
function burst(ctx, c, x, y, r, k) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.rotate(-0.12);
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2, rr2 = i % 2 ? r * 0.86 : r;
        ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
    }
    ctx.closePath();
    ctx.fillStyle = '#f4c95d';
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.shadowBlur = 0;
    setFont(ctx, 900, r * 0.42, HF(c));
    let s = r * 0.42;
    while (ctx.measureText(c.w.price).width > r * 1.55 && s > 20) {
        s -= 2;
        setFont(ctx, 900, s, HF(c));
    }
    ctx.fillStyle = '#1b1b1b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.w.price, 0, 4);
    ctx.textAlign = 'left';
    ctx.restore();
}
const project = {
    key: 'project', label: 'Projects', icon: '📐', note: 'Showroom work: the project, its collection and key details.', from: 'e',
    labels: L({ kicker: 'Collection', title: 'Project name', line: 'Short line', price: '', details: 'Details (one per line: Area: Makati)', cta: 'Button' }),
    words: (i) => ({ kicker: i.cat || 'Our work', title: i.title, line: i.sub, price: '', details: specLines(i.details, 3), cta: 'Inquire about a project like this' }),
    card: (ctx, c, W, H) => {
        box(ctx, 0, 0, W, H, '#ffffff');
        const ph = Math.round(H * (H > 1500 ? 0.5 : 0.52));
        shot(ctx, c.pics[0], 50, 50, W - 100, ph, c.looks, { r: 28 });
        let y = 50 + ph + 50;
        line(ctx, c.w.kicker.toUpperCase(), 60, y, { weight: 800, size: 28, color: c.b.color, maxW: W - 120 });
        y += 36;
        y = text(ctx, c.w.title, 60, y, { weight: 900, size: 72, min: 44, family: HF(c), maxW: W - 120, maxLines: 2, color: '#151515', lh: 1.04 }) + 6;
        y = text(ctx, c.w.line, 60, y, { weight: 500, size: 32, maxW: W - 120, maxLines: 2, color: '#555' }) + 16;
        y = rows(ctx, bits(c.w.details), 60, y, W - 120, { fg: '#151515', soft: '#777', size: 30, n: H > 1500 ? 4 : 3 }) + 20;
        pill(ctx, c.w.cta, 60, y + 34, { bg: c.b.color, fg: inkOn(c.b.color), size: 30 });
        foot(ctx, c, W, H, '#151515');
    },
    scene2: (ctx, c, W, H, p) => {
        box(ctx, 0, 0, W, H, '#ffffff');
        const a = easeOut(p * 1.4), h = H * 0.42;
        shot(ctx, c.pics[0], 40 - (1 - a) * 300, 120, W - 80, h, c.looks, { r: 26 });
        shot(ctx, c.pics[1] ?? c.pics[0], 40 + (1 - a) * 300, 140 + h, W - 80, h, c.looks, { r: 26, zoom: c.pics[1] ? 1 : 1.5 });
        ctx.save();
        ctx.globalAlpha = seg(p, 0.45, 0.8);
        line(ctx, c.w.kicker.toUpperCase(), W / 2, H - 190, { weight: 800, size: 32, color: c.b.color, align: 'center', maxW: W - 120 });
        ctx.restore();
        foot(ctx, c, W, H, '#151515', 110);
    },
};
const service = {
    key: 'service', label: 'Services', icon: '🛠', note: 'What you do, how long, what’s included, book now.', from: 'p',
    labels: L({ kicker: 'Small line on top', title: 'Service', line: 'Duration / schedule', price: 'Price', details: 'Included (one per line)', cta: 'Button' }),
    words: (i) => ({ kicker: i.cat || 'Our service', title: i.title, line: join([i.hours ? `${cm(i.hours)} hour${i.hours === 1 ? '' : 's'}` : '', i.schedule]) || i.sub,
        price: i.price != null ? `from ${peso(i.price)}` : '', details: (i.inclusions.length ? i.inclusions : i.details.map((d) => `${d.label}: ${d.value}`)).slice(0, 4).join('\n'), cta: 'Book now' }),
    card: (ctx, c, W, H) => {
        const soft = mix(c.b.color, '#ffffff', 0.9);
        box(ctx, 0, 0, W, H, soft);
        const ph = Math.round(H * (H > 1500 ? 0.4 : 0.42));
        shot(ctx, c.pics[0], 50, 50, W - 100, ph, c.looks, { r: 30 });
        if (c.w.price.trim())
            pill(ctx, c.w.price, W - 80, 50 + ph - 10, { bg: c.b.color, fg: inkOn(c.b.color), size: 36, align: 'right' });
        let y = 50 + ph + 50;
        line(ctx, c.w.kicker.toUpperCase(), 60, y, { weight: 800, size: 28, color: c.b.color, maxW: W - 120 });
        y += 36;
        y = text(ctx, c.w.title, 60, y, { weight: 900, size: 76, min: 46, family: HF(c), maxW: W - 120, maxLines: 2, color: '#151515', lh: 1.03 }) + 6;
        y = text(ctx, c.w.line ? `⏱ ${c.w.line}` : '', 60, y, { weight: 600, size: 32, maxW: W - 120, maxLines: 1, color: '#444' }) + 18;
        y = checks(ctx, valsOnly(c.w.details), 60, y, W - 120, { fg: '#222', tick: c.b.color, size: 32, n: H > 1500 ? 4 : 3 }) + 20;
        pill(ctx, c.w.cta, 60, y + 34, { bg: '#151515', fg: '#fff', size: 32 });
        foot(ctx, c, W, H, '#151515');
    },
    scene2: (ctx, c, W, H, p) => {
        const soft = mix(c.b.color, '#ffffff', 0.9);
        box(ctx, 0, 0, W, H, soft);
        shot(ctx, c.pics[1] ?? c.pics[0], 0, 0, W, H * 0.45, c.looks, { zoom: 1.1 - 0.1 * p, shadow: false });
        line(ctx, 'WHAT’S INCLUDED', 70, H * 0.45 + 90, { weight: 800, size: 32, color: c.b.color });
        checks(ctx, valsOnly(c.w.details), 70, H * 0.45 + 140, W - 140, { fg: '#222', tick: c.b.color, size: 46, n: 4, reveal: easeOut(p * 1.3) });
        foot(ctx, c, W, H, '#151515');
    },
};
const industrial = {
    key: 'industrial', label: 'Industrial', icon: '🔧', note: 'Model, spec table and a quote button.', from: 'p',
    labels: L({ kicker: 'Model / code', title: 'Product name', line: 'Short line', price: 'Price (or leave blank)', details: 'Specs (one per line: Power: 2.2 kW)', cta: 'Button' }),
    words: (i) => ({ kicker: i.code ? `Model ${i.code}` : i.cat, title: i.title, line: i.sub || i.cat, price: i.price != null ? peso(i.price) : '', details: specLines(i.details, 6), cta: 'Request a quote' }),
    card: (ctx, c, W, H) => {
        box(ctx, 0, 0, W, H, '#eef0f2');
        ctx.strokeStyle = 'rgba(0,0,0,.05)';
        ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 54) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
            ctx.stroke();
        }
        for (let y = 0; y < H; y += 54) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(W, y);
            ctx.stroke();
        }
        const ph = Math.round(H * (H > 1500 ? 0.36 : 0.38));
        shot(ctx, c.pics[0], 50, 50, W - 100, ph, c.looks, { contain: true, bg: '#ffffff', r: 22 });
        let y = 50 + ph + 44;
        pill(ctx, c.w.kicker, 60, y + 4, { bg: '#1f2933', fg: '#fff', size: 26 });
        y += 50;
        y = text(ctx, c.w.title, 60, y, { weight: 900, size: 66, min: 40, family: HF(c), maxW: W - 120, maxLines: 2, color: '#1f2933', lh: 1.04 }) + 14;
        y = rows(ctx, bits(c.w.details), 60, y, W - 120, { fg: '#1f2933', soft: '#5b6670', size: 30, n: H > 1500 ? 8 : 5, zebra: '#ffffff' }) + 26;
        const pw = c.w.price.trim() ? line(ctx, c.w.price, 60, y + 30, { weight: 900, size: 46, color: '#1f2933' }) + 30 : 0;
        pill(ctx, c.w.cta, 60 + pw, y + 30, { bg: c.b.color, fg: inkOn(c.b.color), size: 32 });
        foot(ctx, c, W, H, '#1f2933');
    },
    scene2: (ctx, c, W, H, p) => {
        box(ctx, 0, 0, W, H, '#eef0f2');
        shot(ctx, c.pics[1] ?? c.pics[0], 60, 80, W - 120, H * 0.3, c.looks, { contain: true, bg: '#ffffff', r: 22 });
        line(ctx, 'SPECIFICATIONS', 70, H * 0.3 + 160, { weight: 800, size: 32, color: inkOn(c.b.color) === '#111111' ? mix(c.b.color, '#123850', 0.7) : c.b.color });
        rows(ctx, bits(c.w.details), 70, H * 0.3 + 200, W - 140, { fg: '#1f2933', soft: '#5b6670', size: 38, n: 6, zebra: '#ffffff', reveal: easeOut(p * 1.25) });
        foot(ctx, c, W, H, '#1f2933');
    },
};
export const PROFILES = [retail, property, resort, service, industrial, project, art, sculpture];
export const profileByKey = (k) => PROFILES.find((p) => p.key === k) ?? retail;
const ART_3D = ['sculpture', 'ceramic'];
/** The kind a store starts on. */
export function startProfile(o) {
    if (o.gallery)
        return 'art';
    if (o.showroom)
        return 'project';
    return { hospitality: 'resort', properties: 'property', services: 'service', industrial: 'industrial' }[o.category] ?? 'retail';
}
/** Build 35.3 (owner): the Studio shows only the types that fit the space being edited — its own type, Projects too
 * for a shop linked to a showroom, Art + Sculpture for a gallery. The first one is where the Studio opens. */
export function profilesFor(o) {
    if (o.gallery)
        return ['art', 'sculpture'];
    const own = startProfile(o);
    return !o.showroom && o.linkedRoom ? [own, 'project'] : [own];
}
/** Art: a 3D work opens as Sculpture. */
export const profileForItem = (k, i) => (k === 'art' && i?.art && ART_3D.includes(i.art.type ?? '') ? 'sculpture' : k === 'sculpture' && i?.art && !ART_3D.includes(i.art.type ?? '') && i.art.type ? 'art' : k);
/** One video frame at t seconds (drawn at 1080 × 1920 and scaled to the video size): 3 scenes with a soft cross-fade. */
export function videoFrame(pr, c, ctx, t, outW) {
    const W = SIZE.story.w, H = SIZE.story.h, len = VIDEO.seconds / 3;
    ctx.setTransform(outW / W, 0, 0, outW / W, 0, 0);
    const s1 = pr.scene1 ?? sceneHero;
    const scenes = [s1, pr.scene2, (g, cc, w, h) => pr.card(g, cc.pics[2] ? { ...cc, pics: [cc.pics[2], ...cc.pics.slice(1)] } : cc, w, h)];
    const i = Math.min(2, Math.floor(t / len)), p = Math.min(1, (t - i * len) / len);
    ctx.clearRect(0, 0, W, H);
    scenes[i](ctx, c, W, H, p);
    if (i < 2 && p > 0.88) {
        ctx.save();
        ctx.globalAlpha = (p - 0.88) / 0.12;
        scenes[i + 1](ctx, c, W, H, 0);
        ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
}
/** A caption to paste with the picture. */
export function captionOf(c, link) {
    return [c.title, c.line, c.price, ...valsOnly(c.details).filter((v) => v.trim()).map((v) => `• ${v}`), '', `${c.cta}: ${link}`]
        .filter((x, i, a) => x.trim() !== '' || (i > 0 && a[i - 1].trim() !== '')).join('\n').trim();
}
