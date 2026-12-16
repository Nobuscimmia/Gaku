/* Gaku 額 — rilevamento del foglio e raddrizzamento prospettico (OpenCV.js).
   Funzioni pure: ricevono `cv` e oggetti ImageData-like {data,width,height}.
   Usabile nel browser (window.GakuScanner) e in Node (test). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GakuScanner = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DETECT_MAX = 1000; // lato massimo usato per il rilevamento

  /** Ordina 4 punti in [tl, tr, br, bl]. */
  function orderPoints(pts) {
    const bySum = pts.slice().sort((a, b) => (a.x + a.y) - (b.x + b.y));
    const byDiff = pts.slice().sort((a, b) => (a.y - a.x) - (b.y - b.x));
    const tl = bySum[0], br = bySum[3];
    const tr = byDiff[0], bl = byDiff[3];
    // Se due criteri scelgono lo stesso punto (quadrilatero molto ruotato) ordina per angolo
    const set = new Set([tl, tr, br, bl]);
    if (set.size === 4) return [tl, tr, br, bl];
    const cx = pts.reduce((s, p) => s + p.x, 0) / 4;
    const cy = pts.reduce((s, p) => s + p.y, 0) / 4;
    const s = pts.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    // s è in senso orario partendo da ~sinistra; ruota finché il primo è il più vicino in alto a sinistra
    let best = 0, bestV = Infinity;
    s.forEach((p, i) => { const v = p.x + p.y; if (v < bestV) { bestV = v; best = i; } });
    return [0, 1, 2, 3].map(i => s[(best + i) % 4]);
  }

  function polyArea(q) {
    let a = 0;
    for (let i = 0; i < q.length; i++) {
      const p = q[i], n = q[(i + 1) % q.length];
      a += p.x * n.y - n.x * p.y;
    }
    return Math.abs(a) / 2;
  }

  function isConvexQuad(q) {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (Math.abs(cross) < 1e-6) return false;
      const s = Math.sign(cross);
      if (sign === 0) sign = s; else if (s !== sign) return false;
    }
    return true;
  }

  /** Angoli interni ragionevoli (scarta forme troppo “a punta”). */
  function anglesOk(q) {
    for (let i = 0; i < 4; i++) {
      const p = q[(i + 3) % 4], c = q[i], n = q[(i + 1) % 4];
      const v1x = p.x - c.x, v1y = p.y - c.y, v2x = n.x - c.x, v2y = n.y - c.y;
      const cos = (v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y));
      const deg = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
      if (deg < 45 || deg > 135) return false;
    }
    return true;
  }

  function matToPoints(m) {
    const out = [];
    for (let i = 0; i < m.rows; i++) out.push({ x: m.data32S[i * 2], y: m.data32S[i * 2 + 1] });
    return out;
  }

  /** Cerca quadrilateri nei contorni di un'immagine binaria. */
  function touchesBorder(q, w, h) {
    const m = Math.max(3, Math.min(w, h) * 0.006);
    let n = 0;
    for (const p of q) if (p.x < m || p.y < m || p.x > w - 1 - m || p.y > h - 1 - m) n++;
    return n >= 2;
  }

  function quadsFromBinary(cv, bin, minArea, maxArea, out) {
    const contours = new cv.MatVector();
    const hier = new cv.Mat();
    cv.findContours(bin, contours, hier, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
    for (let i = 0; i < contours.size(); i++) {
      const c = contours.get(i);
      const area = cv.contourArea(c);
      if (area < minArea) { c.delete(); continue; }
      const hull = new cv.Mat();
      cv.convexHull(c, hull, false, true);
      const peri = cv.arcLength(hull, true);
      let found = null;
      for (const f of [0.02, 0.03, 0.045, 0.06]) {
        const approx = new cv.Mat();
        cv.approxPolyDP(hull, approx, f * peri, true);
        if (approx.rows === 4) found = matToPoints(approx);
        approx.delete();
        if (found) break;
      }
      if (found) {
        const q = orderPoints(found);
        const a = polyArea(q);
        if (a >= minArea && a <= maxArea && isConvexQuad(q) && anglesOk(q) && !touchesBorder(q, bin.cols, bin.rows)) {
          // “rettangolarità”: quanto il contorno riempie il quadrilatero
          out.push({ quad: q, area: a, fill: Math.min(1, area / a) });
        }
      }
      hull.delete(); c.delete();
    }
    contours.delete(); hier.delete();
  }

  /**
   * Rileva il foglio/opera nella foto.
   * @returns {{corners:[{x,y}], auto:boolean}} angoli nelle coordinate dell'immagine passata
   */
  function detect(cv, imageData) {
    const W = imageData.width, H = imageData.height;
    const scale = Math.min(1, DETECT_MAX / Math.max(W, H));
    const src = cv.matFromImageData(imageData);
    const small = new cv.Mat();
    if (scale < 1) cv.resize(src, small, new cv.Size(Math.round(W * scale), Math.round(H * scale)), 0, 0, cv.INTER_AREA);
    else src.copyTo(small);
    src.delete();

    const w = small.cols, h = small.rows, imgArea = w * h;
    const minArea = imgArea * 0.08, maxArea = imgArea * 0.985;
    const cands = [];

    const gray = new cv.Mat();
    cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
    const blur = new cv.Mat();
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3));

    // A) bordi Canny a più soglie
    for (const [lo, hi] of [[30, 90], [50, 150], [75, 200]]) {
      const edges = new cv.Mat();
      cv.Canny(blur, edges, lo, hi);
      cv.dilate(edges, edges, kernel, new cv.Point(-1, -1), 2);
      quadsFromBinary(cv, edges, minArea, maxArea, cands);
      edges.delete();
    }

    // B) soglia di Otsu (foglio chiaro su fondo scuro e viceversa) + canale saturazione
    const hsv = new cv.Mat();
    const rgb = new cv.Mat();
    cv.cvtColor(small, rgb, cv.COLOR_RGBA2RGB);
    cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
    const ch = new cv.MatVector();
    cv.split(hsv, ch);
    const sat = ch.get(1);
    cv.GaussianBlur(sat, sat, new cv.Size(7, 7), 0);
    const big = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(9, 9));
    for (const [m, inv] of [[blur, false], [blur, true], [sat, true]]) {
      const bin = new cv.Mat();
      cv.threshold(m, bin, 0, 255, (inv ? cv.THRESH_BINARY_INV : cv.THRESH_BINARY) + cv.THRESH_OTSU);
      cv.morphologyEx(bin, bin, cv.MORPH_CLOSE, big);
      cv.morphologyEx(bin, bin, cv.MORPH_OPEN, big);
      quadsFromBinary(cv, bin, minArea, maxArea, cands);
      bin.delete();
    }
    sat.delete(); ch.delete(); hsv.delete(); rgb.delete(); big.delete();
    kernel.delete(); blur.delete(); gray.delete(); small.delete();

    if (!cands.length) {
      const m = 0.04;
      return {
        auto: false,
        corners: [
          { x: W * m, y: H * m }, { x: W * (1 - m), y: H * m },
          { x: W * (1 - m), y: H * (1 - m) }, { x: W * m, y: H * (1 - m) }
        ]
      };
    }
    // Il quadrilatero più grande e “pieno” vince (di solito il bordo del foglio)
    cands.sort((a, b) => (b.area * (0.6 + 0.4 * b.fill)) - (a.area * (0.6 + 0.4 * a.fill)));
    const best = inset(cands[0].quad, 3.5);
    return { auto: true, corners: best.map(p => ({ x: p.x / scale, y: p.y / scale })) };
  }

  /** Sposta ogni angolo verso il centro di `px` pixel (elimina il filo di sfondo sul bordo). */
  function inset(q, px) {
    const cx = q.reduce((s, p) => s + p.x, 0) / 4, cy = q.reduce((s, p) => s + p.y, 0) / 4;
    return q.map(p => {
      const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy) || 1;
      const k = (px * Math.SQRT2) / d;
      return { x: p.x + dx * k, y: p.y + dy * k };
    });
  }

  /** Dimensioni di destinazione dal quadrilatero. */
  function targetSize(c) {
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const w = Math.max(d(c[0], c[1]), d(c[3], c[2]));
    const h = Math.max(d(c[0], c[3]), d(c[1], c[2]));
    return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
  }

  /**
   * Ritaglia e raddrizza.
   * @param maxOut lato massimo dell'immagine prodotta
   * @returns ImageData-like {data,width,height}
   */
  function warp(cv, imageData, corners, maxOut) {
    maxOut = maxOut || 3000;
    const { w, h } = targetSize(corners);
    const k = Math.min(1, maxOut / Math.max(w, h));
    const ow = Math.max(1, Math.round(w * k)), oh = Math.max(1, Math.round(h * k));
    const src = cv.matFromImageData(imageData);
    const s = cv.matFromArray(4, 1, cv.CV_32FC2, corners.flatMap(p => [p.x, p.y]));
    const d = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, ow, 0, ow, oh, 0, oh]);
    const M = cv.getPerspectiveTransform(s, d);
    const dst = new cv.Mat();
    cv.warpPerspective(src, dst, M, new cv.Size(ow, oh), cv.INTER_CUBIC, cv.BORDER_REPLICATE, new cv.Scalar());
    const out = { data: new Uint8ClampedArray(dst.data), width: ow, height: oh };
    src.delete(); s.delete(); d.delete(); M.delete(); dst.delete();
    return out;
  }

  return { detect, warp, orderPoints, targetSize };
});
