// One fragment shader for every style. Deterministic: no time, no Math.random;
// all randomness comes from the seed through sine-free hashes (stable across GPUs).
// Style order must match STYLE_IDS in shared/state.ts.

export const VERT = /* glsl */ `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

export const FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uStyle;
uniform float uSeed;
uniform vec3 uStops[5];
uniform float uScale;
uniform vec2 uOffset;
uniform float uRot;
uniform float uLightAngle;
uniform float uLight;
uniform float uContrast;
uniform float uGloss;
uniform float uGrain;
uniform float uVignette;
uniform float uOled;
uniform float uSharp;
uniform float uOverlay;
uniform float uCorner;
uniform float uUseImage;
uniform sampler2D uImage;
uniform float uImageAspect;
uniform float uShapeA;
uniform float uShapeB;
uniform float uLayers;
uniform float uGap;
uniform float uGapSide;
uniform float uGaps[8];
uniform vec2 uFlip;
uniform float uGlow;
uniform float uSrcOn;
uniform float uSrcMode;
uniform float uSrcI;
uniform float uSrcSpread;
uniform vec3 uSrcColor;
uniform vec2 uSrcPos;
uniform float uPaper;
uniform float uMatte;
uniform float uWash;
uniform vec3 uWashColor;
uniform float uLeak;
uniform float uLeakSide;

vec2 S; // seed offset

// Hashes without sine (Dave Hoskins), MIT.
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v / 0.97;
}
float h1(float i) { return hash12(vec2(i * 7.13 + uSeed * 1.7, uSeed * 3.1 + i)); }

float softW() { return mix(0.22, 0.012, uSharp); }
mat2 rot(float a) { float c = cos(a); float s = sin(a); return mat2(c, s, -s, c); }
float bevelW() { return mix(0.014, 0.0025, uSharp); }
// Background tone: a soft diagonal wash, never flat black.
float wash(vec2 p) { return 0.16 + 0.1 * (0.5 + 0.5 * dot(normalize(vec2(0.4, 1.0)), p) * 0.6); }

// ---------- styles: each returns a tone/height in 0..1 ----------

// A stack of sheets with wavy edges. Each sheet covers everything above its edge, is
// brighter where its edge curls, and casts a soft shadow onto the sheet beneath.
float sheets(vec2 p, float n, float spacing, float amp, float freq, float drift, float lo, float hi, float curl) {
  float bw = bevelW();
  float t = lo * 0.75;
  float y0 = -spacing * (n - 1.0) * 0.5;
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    if (fi >= n) break;
    float ph = h1(fi + 11.0) * 0.5 + fi * drift;
    float yi = y0 + fi * spacing
      + amp * sin(freq * p.x + S.x + ph)
      + amp * 0.4 * sin(freq * 2.13 * p.x + S.y - ph * 1.7);
    float d = p.y - yi;
    float on = smoothstep(-bw, bw, d);
    float lvl = mix(lo, hi, fi / max(n - 1.0, 1.0));
    float st = lvl + curl * exp(-max(d, 0.0) * 10.0) - 0.07 * smoothstep(0.0, spacing * 2.5, d);
    float sh = exp(-max(-d, 0.0) * mix(9.0, 20.0, uSharp)) * (1.0 - on);
    t *= 1.0 - 0.5 * sh;
    t = mix(t, st, on);
  }
  return clamp(t, 0.0, 1.0);
}

float abstraction(vec2 p) {
  p = rot(-0.6 + (h1(1.0) - 0.5) * 0.9) * p;
  float n = uLayers + 1.0;
  return sheets(p, n, mix(0.18, 0.5, uShapeB), 0.3 * mix(0.3, 1.7, uShapeA), 1.3 * mix(0.6, 1.4, uShapeA), 0.22, 0.22, 0.95, 0.14);
}

float dunes(vec2 p) {
  p = rot(-0.35 + (h1(1.0) - 0.5) * 0.5) * p;
  float n = min(uLayers + 4.0, 10.0);
  return sheets(p, n, 2.07 / n, 0.11 * mix(0.3, 1.7, uShapeB), 2.3 * mix(0.5, 1.5, uShapeA), 0.55, 0.18, 0.88, 0.2);
}

float silk(vec2 p) {
  p = rot(-0.4 + (h1(5.0) - 0.5) * 0.7) * p;
  float y = p.y + mix(0.04, 0.36, uShapeA) * sin(p.x * 1.1 + S.x) + 0.07 * sin(p.x * 2.6 + S.y);
  float band = y / (0.36 * mix(0.45, 1.55, uShapeB));
  float id = floor(band);
  float f = fract(band);
  float lvl = 0.32 + 0.5 * (0.5 + 0.5 * sin(id * 1.25 + S.x));
  float sheen = pow(sin(3.14159 * f), mix(1.2, 2.6, uSharp));
  float crease = smoothstep(0.0, mix(0.09, 0.025, uSharp), f) * smoothstep(0.0, 0.05, 1.0 - f);
  float t = lvl * (0.55 + 0.45 * sheen) + 0.22 * pow(sheen, 14.0);
  return clamp(t * mix(0.5, 1.0, crease), 0.0, 1.0);
}

float aurora(vec2 p) {
  p = rot(0.3 + (h1(1.0) - 0.5) * 0.6) * p;
  float t = wash(p);
  float bw = bevelW() * 2.0;
  float n = uLayers;
  float gap = 1.68 / max(n - 1.0, 1.0);
  float amp = 0.26 * mix(0.3, 1.7, uShapeA);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    if (fi >= n) break;
    float yi = -0.95 + fi * gap + amp * sin(p.x * (1.1 + 0.25 * fi) + S.x + fi * 1.7) + 0.08 * sin(p.x * 2.9 - fi + S.y);
    float d = p.y - yi;
    float ribbon = smoothstep(-bw, bw, d) * exp(-max(d, 0.0) * mix(2.2, 3.5, uSharp) * mix(1.9, 0.5, uShapeB));
    float lvl = 0.38 + 0.52 * fi / max(n - 1.0, 1.0);
    t = mix(t, lvl + 0.18 * exp(-max(d, 0.0) * 8.0), ribbon * 0.85);
  }
  return clamp(t, 0.0, 1.0);
}

float ringLines(float k, float width) {
  float fw = fwidth(k);
  float dist = 0.5 - abs(fract(k) - 0.5);
  return 1.0 - smoothstep(width - fw, width + fw, dist);
}

float orbit(vec2 p) {
  vec2 c = vec2((h1(1.0) - 0.5) * 1.1, (h1(2.0) - 0.5) * 1.1);
  float R = mix(0.16, 0.52, uShapeB) + 0.2 * h1(3.0);
  vec2 q = p - c;
  float r = length(q);
  float t = wash(p) + 0.18 * exp(-r * 1.3);
  float gap = mix(0.025, 0.095, uShapeA) + 0.025 * h1(4.0);
  float k = (r - R) / gap;
  if (k > 0.0 && k < uLayers * 4.0 + 0.5) t += ringLines(k, mix(0.12, 0.05, uSharp)) * 0.32 * exp(-k * 0.12);
  float aa = fwidth(r) * 1.5;
  float inside = 1.0 - smoothstep(R - aa, R + aa, r);
  vec3 n = vec3(q / R, sqrt(max(0.0, 1.0 - dot(q, q) / (R * R))));
  vec3 L = normalize(vec3(cos(uLightAngle), sin(uLightAngle), 0.8));
  float disc = 0.5 + 0.45 * max(dot(n, L), 0.0) + 0.08 * n.z;
  return clamp(mix(t, disc, inside), 0.0, 1.0);
}

float eclipse(vec2 p) {
  vec2 c = vec2((h1(1.0) - 0.5) * 0.5, (h1(2.0) - 0.5) * 0.7);
  float R = mix(0.22, 0.62, uShapeA) + 0.15 * h1(3.0);
  vec2 q = p - c;
  float r = length(q);
  vec3 L = normalize(vec3(cos(uLightAngle), sin(uLightAngle), 0.35));
  float halo = exp(-max(r - R, 0.0) * mix(4.0, 8.0, uSharp) * mix(1.8, 0.25, uShapeB));
  vec2 Ld = normalize(L.xy + 1e-4);
  float lit = 0.5 + 0.5 * dot(normalize(q + 1e-4), Ld);
  float t = wash(p) + 0.32 * halo * (0.35 + 0.65 * lit);
  float aa = fwidth(r) * 1.5;
  float inside = 1.0 - smoothstep(R - aa, R + aa, r);
  vec3 n = vec3(q / R, sqrt(max(0.0, 1.0 - dot(q, q) / (R * R))));
  float diff = max(dot(n, L), 0.0);
  float rim = pow(1.0 - n.z, 3.0) * (0.3 + 0.7 * lit);
  float sphere = 0.1 + 0.6 * pow(diff, 1.4) + 0.35 * rim;
  return clamp(mix(t, sphere, inside), 0.0, 1.0);
}

float contour(vec2 p) {
  float h = fbm(p * 0.9 + S) * 0.7 + fbm(p * 0.35 - S) * 0.4;
  float line = ringLines(h * 16.0 * mix(0.4, 1.6, uShapeA), mix(0.07, 0.035, uSharp) * mix(0.4, 1.6, uShapeB));
  return clamp(0.18 + 0.5 * h + line * 0.24, 0.0, 1.0);
}

float prism(vec2 p) {
  float ang = h1(1.0) * 6.2831;
  vec2 c = vec2((h1(3.0) - 0.5) * 0.5, (h1(4.0) - 0.5) * 0.6);
  vec2 q0 = rot(ang) * (p - c);
  float R = mix(0.3, 0.8, uShapeA) + 0.2 * h1(2.0);
  // Equilateral triangle SDF (Inigo Quilez, MIT).
  const float k = 1.7320508;
  vec2 q = q0;
  q.x = abs(q.x) - R;
  q.y = q.y + R / k;
  if (q.x + k * q.y > 0.0) q = vec2(q.x - k * q.y, -k * q.x - q.y) / 2.0;
  q.x -= clamp(q.x, -2.0 * R, 0.0);
  float sd = -length(q) * sign(q.y);
  // Beam: bands of light leaving the prism on one side.
  vec2 b = rot(0.4) * q0;
  float bwid = mix(0.4, 1.6, uShapeB);
  float beam = smoothstep(0.0, 0.05, b.x) * (1.0 - smoothstep(0.1 * bwid, 0.55 * bwid, abs(b.y - b.x * 0.35)));
  float bands = floor(clamp((b.y - b.x * 0.35 + 0.55 * bwid) / (1.1 * bwid), 0.0, 0.999) * (uLayers + 1.0)) / uLayers;
  float t = wash(p) + 0.15 * exp(-max(sd, 0.0) * 2.5);
  t = mix(t, 0.35 + 0.55 * bands, beam * 0.8);
  // Faces from the centroid, each lit differently.
  float a = atan(q0.y, q0.x);
  float face = floor((a + 3.14159 + 0.5236) / 2.0944);
  vec2 fn = vec2(cos(face * 2.0944 + ang), sin(face * 2.0944 + ang));
  float lvl = 0.55 + 0.3 * dot(fn, vec2(cos(uLightAngle), sin(uLightAngle)));
  float st = lvl + 0.12 * (length(q0) / R) + 0.15 * exp(-abs(sd) * 60.0);
  float aa = fwidth(sd) * 1.5;
  float inside = 1.0 - smoothstep(-aa, aa, sd);
  return clamp(mix(t, st, inside), 0.0, 1.0);
}

float bloom(vec2 p) {
  vec2 c = vec2((h1(1.0) - 0.5) * 0.5, (h1(2.0) - 0.5) * 0.6 - 0.15);
  vec2 q = rot(h1(3.0) * 6.2831) * (p - c);
  float r = length(q);
  float a = atan(q.y, q.x);
  float n = 4.0 + floor(uShapeA * 4.0 + h1(4.0) * 4.0);
  float seg = 6.2831 / n;
  float bw = bevelW();
  float t = wash(p) + 0.1 * exp(-r);
  float rows = uLayers - 1.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    if (fk >= rows) break;
    float R = 1.45 - fk * 1.12 / rows;
    float off = fk * 0.5 * seg + r * 0.3 * (h1(5.0) - 0.5);
    float ap = mod(a + off, seg) - seg * 0.5;
    float x = r * cos(ap);
    float y = r * sin(ap);
    float hw = R * (0.2 + 0.18 * 6.0 / n) * mix(0.5, 1.5, uShapeB) * pow(max(sin(3.14159 * clamp(x / R, 0.0, 1.0)), 0.0), 0.8);
    float d = (hw - abs(y)) * step(0.0, x);
    float on = smoothstep(-bw, bw, d) * step(0.0, x);
    float lvl = 0.26 + 0.38 * fk / max(rows - 1.0, 1.0);
    float st = lvl + 0.22 * (x / R) - 0.12 * abs(y) / max(hw, 1e-3) + 0.06 * (1.0 - smoothstep(0.0, 0.02, abs(y)));
    float sh = exp(-max(-d, 0.0) * 14.0) * (1.0 - on) * step(0.0, x);
    t *= 1.0 - 0.45 * sh;
    t = mix(t, st, on);
  }
  return clamp(t + 0.25 * exp(-r * 14.0), 0.0, 1.0);
}

float facets(vec2 p) {
  vec2 c = vec2((h1(1.0) - 0.5) * 0.4, (h1(2.0) - 0.5) * 0.6 - 0.1);
  vec2 q = p - c;
  float r = length(q);
  float a = atan(q.y, q.x);
  float n = 3.0 + floor(uShapeA * 4.0 + h1(4.0) * 3.0);
  float seg = 6.2831 / n;
  float rotOff = h1(3.0) * seg;
  float apS = mod(a - rotOff, seg) - seg * 0.5;
  float side = apS >= 0.0 ? 1.0 : -1.0;
  float ap = abs(apS);
  vec2 w = r * vec2(cos(ap), sin(ap));
  float R = 0.95 + 0.3 * h1(5.0);
  vec2 tip = vec2(R, 0.0);
  vec2 val = R * mix(0.7, 0.1, uShapeB) * vec2(cos(seg * 0.5), sin(seg * 0.5));
  vec2 e = val - tip;
  vec2 nrm = normalize(vec2(-e.y, e.x));
  float dIn = dot(w - tip, nrm) * sign(dot(-tip, nrm));
  float aa = fwidth(dIn) * 1.5;
  float inside = smoothstep(-aa, aa, dIn);
  float spikeA = a - apS;
  vec2 fn = vec2(cos(spikeA + side * 1.5708), sin(spikeA + side * 1.5708));
  float lvl = 0.52 + 0.33 * dot(fn, vec2(cos(uLightAngle), sin(uLightAngle)));
  lvl += (r > R * 0.5 ? 0.06 : -0.04);
  float seam = 1.0 - smoothstep(0.0, mix(0.012, 0.004, uSharp), w.y);
  float st = lvl + 0.1 * seam + 0.1 * (r / R);
  float t = wash(p) + 0.18 * exp(-max(dIn * -1.0, 0.0) * 3.0);
  return clamp(mix(t, st, inside), 0.0, 1.0);
}

float ripples(vec2 p) {
  float w = 0.0;
  float srcs = max(uLayers - 2.0, 1.0);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi >= srcs) break;
    vec2 s = (vec2(h1(fi * 2.0 + 5.0), h1(fi * 2.0 + 6.0)) - 0.5) * vec2(2.4, 3.0);
    float d = length(p - s);
    w += sin(d * (6.0 + 3.0 * h1(fi + 70.0)) * mix(0.5, 1.5, uShapeA) - fi) / (1.0 + d * 0.8);
  }
  w *= sqrt(3.0 / srcs);
  float line = ringLines(w * 2.2, mix(0.08, 0.04, uSharp) * mix(0.4, 1.6, uShapeB));
  return clamp(wash(p) + 0.18 * (0.5 + 0.3 * w) + 0.32 * line, 0.0, 1.0);
}

float starLayer(vec2 p, float density, float thresh, float size) {
  vec2 g = p * density;
  vec2 id = floor(g);
  float best = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cid = id + vec2(float(x), float(y));
      float h = hash12(cid + S * 13.0);
      if (h < thresh) continue;
      vec2 pos = cid + 0.15 + 0.7 * hash22(cid + S);
      vec2 v = g - pos;
      float d = length(v);
      float mag = (h - thresh) / (1.0 - thresh);
      float core = exp(-d * d / (size * size * (0.3 + mag)));
      best = max(best, core * (0.4 + 0.6 * mag));
    }
  }
  return best;
}
float sparkles(vec2 p, float density, float thresh) {
  vec2 g = p * density;
  vec2 id = floor(g);
  float sum = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cid = id + vec2(float(x), float(y));
      float h = hash12(cid + S * 7.0 + 3.1);
      if (h < thresh) continue;
      vec2 v = g - (cid + 0.2 + 0.6 * hash22(cid - S));
      float mag = (h - thresh) / (1.0 - thresh);
      float sharp = mix(25.0, 60.0, uSharp);
      float cross = exp(-abs(v.x) * sharp) * exp(-abs(v.y) * 5.0) + exp(-abs(v.y) * sharp) * exp(-abs(v.x) * 5.0);
      float core = exp(-length(v) * 22.0);
      float halo = exp(-length(v) * 6.0) * 0.3;
      sum += (core + 0.55 * cross + halo) * (0.4 + 0.6 * mag);
    }
  }
  return sum;
}
float starlight(vec2 p) {
  vec2 gc = vec2((h1(1.0) - 0.5) * 1.4, (h1(2.0) - 0.5) * 1.2);
  float glow = exp(-length(p - gc) * 1.1);
  float neb = fbm(p * 1.1 + S);
  float t = 0.12 + 0.3 * glow + 0.14 * neb * (0.4 + glow);
  float dens = mix(0.5, 1.5, uShapeA);
  t += starLayer(p, 22.0 * dens, 0.8, 0.09) * 0.55 + starLayer(p + 2.3, 48.0 * dens, 0.86, 0.08) * 0.35;
  t += sparkles(p, 3.2, mix(0.85, 0.4, uShapeB)) * mix(0.3, 0.8, uShapeB);
  return clamp(t, 0.0, 1.0);
}

// Tall satin ribbons side by side. Only a soft band across the middle is lit; above and below
// they sink into near-black, which leaves the top and bottom free for the time and complications.
float ribbons(vec2 p) {
  float n = uLayers;
  // Horizontal satin ribbons with a gentle wave, stacked in the middle of the screen.
  float amp = mix(0.0, 0.13, uShapeA);
  float ph = 0.2 + (h1(2.0) - 0.5) * 0.8;
  float y = p.y + amp * sin(p.x * 2.1 + ph);
  // The stack keeps its height: fewer ribbons means wider ribbons.
  float H = 1.0;
  float w = H / n;
  float cy = -0.15;
  // Uneven ribbons: random widths, and each seam wanders on its own so gaps open and close.
  float sumW = 0.0;
  for (int i = 0; i < 9; i++) {
    if (float(i) >= n) break;
    sumW += 0.6 + 0.8 * hash12(vec2(float(i), uSeed + 11.0));
  }
  float seamAmp = mix(0.08, 0.24, uShapeA) * w;
  float s0 = cy - H * 0.5;
  float lo = s0;
  float hi = lo;
  float b0 = lo;
  float acc = 0.0;
  float id = -1.0;
  for (int i = 0; i <= 9; i++) {
    float fi = float(i);
    if (fi > n) break;
    float seam = s0 + acc / sumW * H;
    if (i > 0 && fi < n) {
      float r = hash12(vec2(fi, uSeed + 13.0));
      seam += seamAmp * sin(p.x * (1.4 + 1.8 * r) + 6.28 * hash12(vec2(fi, uSeed + 17.0)));
    }
    if (i == 0) b0 = seam;
    if (seam <= y) { lo = seam; id = fi; } else { hi = seam; break; }
    hi = seam;
    if (fi < n) acc += 0.6 + 0.8 * hash12(vec2(fi, uSeed + 11.0));
  }
  float top = s0 + H;
  if (id >= n) { lo = top; hi = top + 1.0; }
  if (id < 0.0) { hi = b0; lo = b0 - 1.0; }
  float rw = max(hi - lo, 1e-4);
  float f = (y - lo) / rw;
  // Soft edge of the whole stack: antialiased, with a faint shadow instead of a hard cut.
  float d = min(y - b0, top - y);
  float aa = 0.006;
  float inside = smoothstep(-aa, aa, d);
  float bg = 0.03;
  float shadow = (1.0 - inside) * exp(-max(-d, 0.0) * 18.0) * 0.03;
  // The lit column: slanted, soft on the left, falls off quicker on the right.
  float bw = mix(0.2, 0.6, uShapeB);
  float jit = (hash12(vec2(id, uSeed)) - 0.5) * 0.02;
  float lx = p.x + 0.35 * p.y - (h1(3.0) - 0.5) * 0.2 + jit;
  float lit = smoothstep(-bw - 0.45, -bw + 0.3, lx) * (1.0 - smoothstep(bw - 0.02, bw + 0.16, lx));
  float streak = exp(-pow((lx - 0.05) / (0.18 + 0.2 * uShapeB), 2.0));
  float lvl = 0.82 + 0.16 * hash12(vec2(id, uSeed + 1.0));
  // Outer ribbons a touch dimmer so the stack settles into the dark.
  float rel = (id + 0.5) / n;
  float outer = 1.0 - 0.18 * pow(abs(rel - 0.5) * 2.0, 3.0);
  // Across one ribbon: brighter near the top edge, a little shade at the bottom fold.
  float across = 0.82 + 0.18 * smoothstep(0.0, 0.7, 1.0 - f);
  float gr = hash12(vec2(id, uSeed + 4.0));
  float gw = mix(0.016, 0.008, uSharp) * (0.3 + 2.4 * gr * gr);
  float dLo = y - lo;
  float dHi = hi - y;
  // User spacing: an open dark slot at every inner seam, optionally fanning wider to one side.
  float fan = uGapSide < 0.5 ? 1.0 : clamp(1.0 + 2.2 * (uGapSide < 1.5 ? -p.x : p.x), 0.0, 3.0);
  // Each gap has its own multiplier; uGaps is ordered top gap first.
  float g = uGap * 0.09 * fan;
  int ii = int(id);
  int nn = int(n);
  float gLo = id > 0.0 ? g * uGaps[clamp(nn - 1 - ii, 0, 7)] : 0.0;
  float gHi = id < n - 1.0 ? g * uGaps[clamp(nn - 2 - ii, 0, 7)] : 0.0;
  dLo -= gLo;
  dHi -= gHi;
  float solid = smoothstep(-aa, aa, dLo) * smoothstep(-aa, aa, dHi);
  float crease = smoothstep(0.0, gw, dLo) * smoothstep(0.0, gw * 0.5, dHi);
  float edge = exp(-dHi * mix(160.0, 420.0, uSharp)) * step(0.4, hash12(vec2(id, uSeed + 7.0)));
  float base = 0.085;
  float t = base + lit * lvl * outer * across * (0.58 + 0.22 * streak) + edge * (0.05 + 0.25 * lit * streak);
  t *= mix(0.4, 1.0, crease);
  float slot = bg + 0.025 * exp(-max(-min(dLo, dHi), 0.0) * 40.0);
  t = mix(slot, t, solid);
  return clamp(mix(bg + shadow, t, inside), 0.0, 1.0);
}

// A replica of one satin wallpaper, measured in its own 2000 x 1125 pixel space.
float satinSeam(float X, float y0, float a, float r) {
  float cc = mix(0.0, 2.0, uShapeA);
  return y0 + a * cc * smoothstep(250.0, 1550.0, X) - r * cc * smoothstep(1600.0, 2050.0, X);
}
float below(float s, float Y, float aa) { return smoothstep(s - aa, s + aa, Y); }
float satin(vec2 p) {
  float X = 1010.0 + p.x * 900.0;
  float Y = 562.5 - p.y * 562.5;
  float aa = max(fwidth(Y), 0.6);
  float s0 = satinSeam(X, 75.0, 95.0, 70.0);
  float s1 = satinSeam(X, 268.0, 90.0, 0.0);
  float s2 = satinSeam(X, 450.0, 98.0, 0.0);
  float s3 = satinSeam(X, 625.0, 115.0, 0.0);
  float s4 = satinSeam(X, 772.0, 135.0, 25.0);
  float s5 = satinSeam(X, 912.0, 148.0, 0.0);

  // Work in the reference's brightness (0-255), measured along the lit column.
  float bw = mix(0.6, 1.4, uShapeB);
  float lx = clamp((X - 1000.0 + 700.0 * bw) / (700.0 * bw), 0.0, 1.0);
  float left = pow(lx, 1.6) * (1.0 - 0.1 * clamp((Y - 180.0) / 700.0, 0.0, 1.0));
  float rx = X + 0.17 * (Y - 380.0);
  float right = 1.0 - smoothstep(1000.0 + 150.0 * bw, 1000.0 + 760.0 * bw, rx);
  float lit = left * right;
  float rib = 17.0 + 150.0 * lit;
  float bgL = 38.0 + 4.0 * smoothstep(0.0, 2000.0, X) - 3.0 * smoothstep(0.0, 80.0, Y);
  float L = mix(bgL, rib, below(s0, Y, aa));

  // Upper seams only start a sixth of the way in; below each, a short cast shadow.
  float vis = smoothstep(300.0, 380.0, X);
  L *= 1.0 - vis * 0.22 * below(s1, Y, aa) * exp(-max(Y - s1, 0.0) / 22.0);
  L *= 1.0 - vis * 0.22 * below(s2, Y, aa) * exp(-max(Y - s2, 0.0) / 22.0);
  L *= 1.0 - 0.18 * below(s3, Y, aa) * exp(-max(Y - s3, 0.0) / 26.0);
  // Thin fold highlights just under the upper seams, in the light.
  float mid = exp(-pow((X - 1000.0) / 270.0, 2.0));
  L += 45.0 * lit * mid * exp(-pow((Y - (s1 + 25.0 + 0.03 * (X - 1000.0))) / 4.5, 2.0));
  L += 30.0 * lit * mid * exp(-pow((Y - (s2 + 12.0)) / 3.5, 2.0));

  // Dark gaps: hairlines on the left, opening up to the right.
  float g3 = 2.0 + 8.0 * smoothstep(500.0, 1600.0, X);
  L = mix(L, 10.0 + 8.0 * lit, below(s3 - 1.0, Y, aa) * (1.0 - below(s3 + g3, Y, aa)));
  float g4 = 4.0 + 24.0 * smoothstep(500.0, 1700.0, X);
  L = mix(L, 9.0 + 6.0 * lit, below(s4, Y, aa) * (1.0 - below(s4 + g4, Y, aa)));
  L += 25.0 * lit * exp(-pow((Y - (s4 + g4 + 3.0)) / 2.5, 2.0));
  L *= 1.0 - 0.15 * below(s4 + g4, Y, aa) * exp(-max(Y - s4 - g4, 0.0) / 30.0);

  // Below the last seam: a dark ribbon with only a trace of the light.
  float g5 = 5.0;
  float bottom = 20.0 + 10.0 * smoothstep(700.0, 1600.0, X) + 12.0 * lit;
  L = mix(L, 11.0, below(s5, Y, aa) * (1.0 - below(s5 + g5, Y, aa)));
  L = mix(L, bottom, below(s5 + g5, Y, aa));

  // Back to a palette position: invert the Satin ramp (stop brightness 9, 20, 46, 150, 208).
  float t;
  if (L < 20.0) t = 0.25 * clamp((L - 9.0) / 11.0, 0.0, 1.0);
  else if (L < 46.0) t = 0.25 + 0.25 * (L - 20.0) / 26.0;
  else if (L < 150.0) t = 0.5 + 0.25 * (L - 46.0) / 104.0;
  else t = 0.75 + 0.25 * (L - 150.0) / 58.0;
  return clamp(t, 0.0, 1.0);
}

vec2 toPattern(vec2 uv) {
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0; // y up, height = 2
  p -= uOffset;
  float c = cos(-uRot);
  float s = sin(-uRot);
  p = mat2(c, s, -s, c) * p;
  return p * uFlip / uScale;
}

vec4 imageSample(vec2 p) {
  float aspect = uRes.x / uRes.y;
  float imgH = max(2.0, 2.0 * aspect / uImageAspect);
  float imgW = imgH * uImageAspect;
  vec2 tuv = vec2(p.x / imgW + 0.5, 0.5 - p.y / imgH);
  if (tuv.x < 0.0 || tuv.x > 1.0 || tuv.y < 0.0 || tuv.y > 1.0) return vec4(0.0, 0.0, 0.0, 1.0);
  return texture(uImage, tuv);
}

float field(vec2 p) {
  if (uUseImage > 0.5) {
    vec3 c = imageSample(p).rgb;
    return dot(c, vec3(0.299, 0.587, 0.114));
  }
  int st = int(uStyle + 0.5);
  if (st == 0) return aurora(p);
  if (st == 1) return dunes(p);
  if (st == 2) return orbit(p);
  if (st == 3) return eclipse(p);
  if (st == 4) return contour(p);
  if (st == 5) return prism(p);
  if (st == 6) return abstraction(p);
  if (st == 7) return silk(p);
  if (st == 8) return bloom(p);
  if (st == 9) return facets(p);
  if (st == 10) return ripples(p);
  if (st == 11) return starlight(p);
  if (st == 12) return ribbons(p);
  return satin(p);
}

vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 4.0;
  if (t < 1.0) return mix(uStops[0], uStops[1], t);
  if (t < 2.0) return mix(uStops[1], uStops[2], t - 1.0);
  if (t < 3.0) return mix(uStops[2], uStops[3], t - 2.0);
  return mix(uStops[3], uStops[4], t - 3.0);
}

float ellipse(vec2 uv, vec2 c, vec2 r) {
  vec2 d = (uv - c) / r;
  return 1.0 - smoothstep(0.15, 1.0, length(d));
}

// Quiet, darker zones under the time and complications. uv: x right, y down.
float calmMask(vec2 uv) {
  int o = int(uOverlay + 0.5);
  if (o == 0) return max(ellipse(uv, vec2(0.5, 0.18), vec2(0.75, 0.3)), ellipse(uv, vec2(0.5, 0.04), vec2(0.6, 0.12)));
  if (o == 1) return max(ellipse(uv, vec2(0.5, 0.82), vec2(0.75, 0.3)), ellipse(uv, vec2(0.5, 0.96), vec2(0.6, 0.12)));
  if (o == 2) {
    float m = ellipse(uv, vec2(0.5, 0.2), vec2(0.45, 0.16));
    m = max(m, ellipse(uv, vec2(0.12, 0.08), vec2(0.2, 0.12)));
    m = max(m, ellipse(uv, vec2(0.88, 0.08), vec2(0.2, 0.12)));
    m = max(m, ellipse(uv, vec2(0.12, 0.92), vec2(0.2, 0.12)));
    m = max(m, ellipse(uv, vec2(0.88, 0.92), vec2(0.2, 0.12)));
    return m;
  }
  return ellipse(uv, vec2(0.75, 0.1), vec2(0.35, 0.13));
}

void main() {
  S = hash22(vec2(uSeed * 1.37, 7.3)) * 100.0;
  vec2 uv = vUv;
  vec2 uvd = vec2(uv.x, 1.0 - uv.y);
  vec2 p = toPattern(uv);

  // Neighbours one pixel away on screen, so the bump follows rotation and flips.
  float e = 2.0 / uRes.y;
  float h = field(p);
  float hx = field(toPattern(uv + vec2(1.0 / uRes.x, 0.0)));
  float hy = field(toPattern(uv + vec2(0.0, 1.0 / uRes.y)));

  float k = pow(3.0, (uContrast - 0.5) * 2.0);
  // The satin replica keeps its tones exactly, no calm zones.
  float calm = int(uStyle + 0.5) == 13 ? 0.0 : calmMask(uvd);

  vec3 col;
  if (uUseImage > 0.5) {
    col = imageSample(p).rgb;
    col = clamp((col - 0.5) * k + 0.5, 0.0, 1.0);
  } else {
    float t = clamp((h - 0.5) * k + 0.5, 0.0, 1.0);
    // Calm zones move down the palette (keeps the hue) instead of greying the colour.
    t = mix(t, 0.04 + t * 0.28, calm * 0.92);
    col = ramp(t);
  }

  // Light: bump normal from the height field.
  vec2 grad = vec2(hx - h, hy - h) / e * uScale;
  vec2 tilt = grad * 0.06;
  tilt /= 1.0 + length(tilt); // steep bevels tilt at most 45 degrees, no black outlines
  vec3 n = normalize(vec3(-tilt, 1.0));
  float aspect = uRes.x / uRes.y;
  // Light source position in screen units (x right, y up), and the direction towards it.
  vec2 sp = vec2(uSrcPos.x, 1.0 - uSrcPos.y);
  vec2 toSrc = (sp - uv) * vec2(aspect, 1.0);
  float dSrc = length(toSrc);
  vec3 L = normalize(vec3(cos(uLightAngle), sin(uLightAngle), 0.9));
  if (uSrcOn > 0.5) L = normalize(vec3(toSrc / max(dSrc, 1e-3), 0.9));
  float diff = dot(n, L);
  float shade = mix(1.0, 0.45 + 0.75 * diff, uLight);
  vec3 R = reflect(-L, n);
  float spec = pow(max(R.z, 0.0), mix(6.0, 80.0, uGloss)) * uGloss * uLight;
  col = col * shade + spec * 0.55 * mix(uStops[3], vec3(1.0), 0.5);

  // Glow: the brightest tones bleed light.
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col += mix(col, uStops[4], 0.4) * smoothstep(0.35, 0.95, luma) * uGlow * 0.7;

  // Light source: bloom (a soft light), spotlight (a pool, the rest falls dark) or rim (edges facing it light up).
  if (uSrcOn > 0.5) {
    float rad = mix(0.08, 0.75, uSrcSpread);
    float fall = exp(-dSrc * dSrc / (rad * rad));
    // Light stays off the quiet zones so the time stays readable.
    float keep = 1.0 - 0.7 * calm;
    int m = int(uSrcMode + 0.5);
    if (m == 0) {
      // Screen blend: brightens without clipping everything to white.
      vec3 add = uSrcColor * (fall * 0.75 + exp(-dSrc / rad) * 0.15) * uSrcI * keep;
      col = 1.0 - (1.0 - col) * (1.0 - clamp(add, 0.0, 1.0));
    } else if (m == 1) {
      float pool = 1.0 - smoothstep(rad * 0.7, rad * 1.6, dSrc);
      col *= mix(1.0 - 0.85 * uSrcI, 1.0 + 0.4 * uSrcI * keep, pool);
      col += uSrcColor * pool * uSrcI * 0.08 * keep;
    } else {
      float edge = max(dot(tilt / max(length(tilt), 1e-4), toSrc / max(dSrc, 1e-3)), 0.0) * smoothstep(0.02, 0.25, length(tilt));
      col += uSrcColor * edge * uSrcI * 1.2 * mix(0.35, 1.0, exp(-dSrc * dSrc / (rad * rad * 4.0))) * keep;
      col += uSrcColor * fall * uSrcI * 0.15 * keep;
    }
  }

  // Calm zones: darker and flatter.
  col = mix(col, col * 0.85, calm * 0.5);

  // Tone: matte fade lifts the blacks, colour wash tints the whole image.
  col = col * (1.0 - 0.25 * uMatte) + uMatte * 0.16 * mix(vec3(0.6), uStops[2], 0.5);
  vec3 tinted = col * mix(vec3(1.0), uWashColor * 1.35, 0.75) + uWashColor * 0.06;
  col = mix(col, tinted, uWash * 0.8);

  // Vignette.
  float v = length((uv - 0.5) * vec2(1.0, 0.9)) * 1.4;
  col *= 1.0 - uVignette * smoothstep(0.35, 1.05, v) * 0.85;

  // Light leak from one side, screen-blended.
  int ls = int(uLeakSide + 0.5);
  float ld = ls == 0 ? uv.x : ls == 1 ? 1.0 - uv.x : ls == 2 ? 1.0 - uv.y : uv.y;
  float along = ls < 2 ? uv.y : uv.x;
  float leak = exp(-ld * 3.2) * (0.65 + 0.35 * sin(along * 5.0 + S.x)) * uLeak;
  vec3 leakCol = mix(vec3(1.0, 0.45, 0.2), vec3(1.0, 0.8, 0.5), along);
  col = 1.0 - (1.0 - col) * (1.0 - leakCol * leak);

  // OLED blend: deep black towards the rounded display edge.
  vec2 px = uv * uRes;
  float r = uCorner * uRes.x;
  vec2 q = abs(px - uRes * 0.5) - (uRes * 0.5 - r);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float band = 0.2 * uRes.x * uOled + 0.001;
  col *= 1.0 - smoothstep(-band, 0.0, sd) * min(1.0, uOled * 1.4);

  // Grain, deterministic per pixel.
  // One grain cell per native display pixel (a 500 px tall reference), whatever the render size.
  vec2 cell = floor(uv * uRes / max(uRes.y / 500.0, 1.0));
  float g = hash12(cell + uSeed * 17.0) - 0.5;
  col += g * uGrain * 0.12;

  // Paper: soft fibres at a fixed physical scale, multiplied in.
  vec2 pp = uv * vec2(aspect, 1.0) * 90.0;
  float fib = noise(pp + S) * 0.45 + noise(pp * 2.7 - S) * 0.25 + noise(pp * 0.12 + S.yx) * 0.3;
  col *= 1.0 + (fib - 0.5) * uPaper * 0.3;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
