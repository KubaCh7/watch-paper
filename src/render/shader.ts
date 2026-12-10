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

// ---------- styles: each returns a height in 0..1 ----------
float aurora(vec2 p) {
  // Curtains: a wavy lower edge, light fading upwards, fine vertical rays.
  // Low-frequency warp with slope < 1 so x never folds back on itself (that made a seam).
  float x = p.x + 0.35 * (noise(vec2(p.x * 0.7, p.y * 0.3) + S) - 0.5);
  float f = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float centre = -0.5 + fi * 0.5 + 0.6 * (fbm(vec2(x * 0.9 + fi * 3.1, 1.7 + fi) + S.yx) - 0.5);
    float dy = p.y - centre;
    float edge = mix(14.0, 30.0, uSharp);
    float body = exp(-max(-dy, 0.0) * edge) * exp(-max(dy, 0.0) * (2.0 + fi));
    float rays = fbm(vec2(x * 16.0 + fi * 7.0, p.y * 0.35) + S);
    rays = pow(rays, 1.6) * 1.9;
    float folds = 0.55 + 0.45 * sin(x * 4.0 + fi * 2.0 + 5.0 * fbm(vec2(x * 1.6, fi) + S));
    f += body * (0.2 + 0.8 * rays) * folds * (1.0 - fi * 0.45);
  }
  return clamp(0.05 + f * 1.05, 0.0, 1.0);
}

float silk(vec2 p) {
  vec2 q = vec2(fbm(p * 0.6 + S), fbm(p * 0.6 + S + 5.2)) - 0.5;
  float a = h1(5.0) * 3.14;
  vec2 dir = vec2(cos(a), sin(a));
  float d = dot(p, dir);
  float v = 0.65 * sin(d * 6.0 + q.x * 6.0 + 2.0 * sin(dot(p, vec2(-dir.y, dir.x)) * 1.7)) + 0.35 * sin(d * 10.0 + q.y * 5.0 + 1.3);
  float folds = 0.5 + 0.5 * v;
  folds = smoothstep(0.0, 1.0, folds);
  folds = pow(folds, mix(0.8, 1.7, uSharp));
  return clamp(0.1 + 0.88 * folds, 0.0, 1.0);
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
      vec2 pos = cid + hash22(cid + S);
      float d = length(g - pos);
      float mag = (h - thresh) / (1.0 - thresh);
      float r = size * (0.4 + mag);
      float core = smoothstep(r, r * mix(0.2, 0.85, uSharp), d);
      float halo = exp(-d * mix(7.0, 14.0, uSharp)) * 0.35 * mag;
      best = max(best, core * (0.55 + 0.45 * mag) + halo);
    }
  }
  return best;
}
float starlight(vec2 p) {
  float neb = fbm(p * 1.4 + S) * fbm(p * 2.8 - S.yx);
  float band = exp(-pow((p.x * 0.6 + p.y * 0.8 - (h1(3.0) - 0.5)) * 1.8, 2.0));
  float n = neb * (0.35 + 0.65 * band);
  float s = starLayer(p, 14.0, 0.86, 0.16) + starLayer(p + 3.7, 34.0, 0.8, 0.13) * 0.75 + starLayer(p - 1.3, 70.0, 0.85, 0.12) * 0.45;
  return clamp(0.03 + n * 1.1 + s, 0.0, 1.0);
}

float dunes(vec2 p) {
  float h = p.y * 4.5 + fbm(p * vec2(1.3, 2.4) + S) * 2.6 + sin(p.x * 1.7 + S.x) * 0.5;
  float t = fract(h * 0.5);
  float crest = mix(0.7, 0.92, uSharp);
  float ridge = t < crest ? t / crest : (1.0 - t) / (1.0 - crest);
  ridge = pow(clamp(ridge, 0.0, 1.0), mix(0.8, 1.6, uSharp));
  float depth = smoothstep(1.2, -1.0, p.y);
  return clamp(0.1 + ridge * (0.45 + 0.4 * depth), 0.0, 1.0);
}

float orbit(vec2 p) {
  vec2 c = (vec2(h1(1.0), h1(2.0)) - 0.5) * 0.5;
  float d = length(p - c);
  float glow = exp(-d * 3.5) * 0.55;
  float sw = softW() * 0.08 + 0.003;
  float lines = 0.0;
  float f = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float rr = 0.18 + fi * 0.17 + (h1(fi + 10.0) - 0.5) * 0.05;
    lines += (1.0 - smoothstep(0.0, sw, abs(d - rr))) * 0.22;
    float a = h1(fi + 20.0) * 6.2831;
    vec2 pp = c + rr * vec2(cos(a), sin(a));
    float pr = 0.025 + 0.05 * h1(fi + 30.0);
    float dp = length(p - pp);
    f = max(f, (1.0 - smoothstep(pr * 0.85, pr, dp)) * (0.6 + 0.4 * h1(fi + 40.0)));
  }
  float sun = 1.0 - smoothstep(0.08, 0.1, d);
  return clamp(0.05 + glow + lines + f + sun, 0.0, 1.0);
}

float eclipse(vec2 p) {
  vec2 c = vec2((h1(1.0) - 0.5) * 0.3, 0.05 + (h1(2.0) - 0.5) * 0.3);
  float R = 0.32 + h1(3.0) * 0.12;
  vec2 q = p - c;
  float d = length(q);
  float a = atan(q.y, q.x);
  float rays = fbm(vec2(a * 3.0, d * 1.5) + S);
  float corona = exp(-max(d - R, 0.0) * mix(4.0, 9.0, uSharp)) * (0.45 + 0.7 * rays);
  float ring = exp(-abs(d - R) * mix(25.0, 120.0, uSharp));
  float inside = 1.0 - smoothstep(R - 0.004, R, d);
  float f = mix(corona * 0.85 + ring * 0.6, 0.015, inside);
  return clamp(0.03 + f, 0.0, 1.0);
}

float contour(vec2 p) {
  float h = fbm(p * 1.2 + S) * 0.75 + fbm(p * 0.4 - S) * 0.35;
  float k = h * 14.0;
  float fw = fwidth(k);
  float dist = 0.5 - abs(fract(k) - 0.5); // 0 on a contour line
  // Width in pattern units so preview, thumbnails and the 2x export match; fwidth only anti-aliases.
  float w = mix(0.07, 0.035, uSharp);
  float line = 1.0 - smoothstep(w - fw * 0.75, w + fw * 0.75, dist);
  return clamp(h * 0.55 + line * 0.45, 0.0, 1.0);
}

float prism(vec2 p) {
  float a1 = h1(1.0) * 3.14;
  float a2 = a1 + 1.0 + h1(2.0);
  vec2 d1 = vec2(cos(a1), sin(a1));
  vec2 d2 = vec2(cos(a2), sin(a2));
  float v = 0.5 + 0.5 * sin(dot(p, d1) * 5.0 + 1.6 * sin(dot(p, d2) * 3.0 + S.x));
  float steps = 7.0;
  float edge = fract(v * steps);
  float sw = softW();
  float smoothStep = (floor(v * steps) + smoothstep(1.0 - sw, 1.0, edge)) / (steps - 1.0);
  float beam = exp(-pow(dot(p, vec2(-d1.y, d1.x)) * 1.6, 2.0));
  return clamp(mix(v, smoothStep, 0.5 + 0.5 * uSharp) * (0.45 + 0.6 * beam), 0.0, 1.0);
}

float abstraction(vec2 p) {
  float f = 0.08;
  float sw = softW() * 0.25 + 0.004;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 c = (vec2(h1(fi * 3.0), h1(fi * 3.0 + 1.0)) - 0.5) * vec2(1.6, 2.0);
    float r = 0.18 + h1(fi * 3.0 + 2.0) * 0.45;
    float lvl = 0.2 + 0.8 * h1(fi + 50.0);
    float shape;
    if (h1(fi + 60.0) > 0.55) {
      vec2 q = abs(p - c) - vec2(r, r * 0.6);
      float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r * 0.25;
      shape = 1.0 - smoothstep(-sw, sw, sd);
    } else {
      shape = 1.0 - smoothstep(r - sw, r + sw, length(p - c));
    }
    f = mix(f, lvl, shape);
  }
  return f;
}

float bloom(vec2 p) {
  vec2 c = vec2((h1(1.0) - 0.5) * 0.4, (h1(2.0) - 0.5) * 0.5);
  vec2 q = p - c;
  float r = length(q);
  float a = atan(q.y, q.x);
  float n = 5.0 + floor(h1(3.0) * 4.0);
  float f = 0.05;
  float sw = softW() * 0.2 + 0.004;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float R = 0.95 - fk * 0.2;
    float pet = 0.5 + 0.5 * cos(a * n + fk * 0.5 + r * 2.0 * (h1(4.0) - 0.5));
    float edge = R * (0.55 + 0.45 * pow(pet, 0.7));
    float lvl = 0.25 + fk * 0.22;
    float inside = 1.0 - smoothstep(edge - sw, edge + sw, r);
    float vein = 0.85 + 0.15 * cos(a * n * 2.0 + fk);
    f = mix(f, lvl * vein * (0.75 + 0.25 * (1.0 - r / R)), inside);
  }
  f = max(f, exp(-r * 18.0));
  return clamp(f, 0.0, 1.0);
}

float facets(vec2 p) {
  vec2 g = p * 3.0;
  vec2 id = floor(g);
  vec2 f = fract(g);
  float d1 = 9.0;
  float d2 = 9.0;
  vec2 best = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 pt = o + hash22(id + o + S);
      float d = length(f - pt);
      if (d < d1) { d2 = d1; d1 = d; best = id + o; } else if (d < d2) { d2 = d; }
    }
  }
  float h = hash12(best + S * 3.0);
  vec2 nrm = hash22(best * 1.7 + S) - 0.5;
  vec2 L = vec2(cos(uLightAngle), sin(uLightAngle));
  float shade = dot(normalize(nrm + 0.0001), L) * 0.25;
  float edge = smoothstep(0.0, softW() * 0.3 + 0.01, d2 - d1);
  float base = 0.15 + 0.6 * h * (0.6 + 0.4 * fbm(best * 0.3 + S)) + shade;
  return clamp(base * mix(0.4, 1.0, edge), 0.0, 1.0);
}

float ripples(vec2 p) {
  float w = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 s = (vec2(h1(fi * 2.0 + 5.0), h1(fi * 2.0 + 6.0)) - 0.5) * vec2(1.6, 2.0);
    float d = length(p - s);
    w += cos(d * (18.0 + 10.0 * h1(fi + 70.0)) - fi) / (1.0 + d * 2.5);
  }
  float v = 0.5 + 0.22 * w;
  float k = mix(1.0, 4.0, uSharp);
  v = clamp(0.5 + (v - 0.5) * k, 0.0, 1.0);
  return clamp(0.08 + v * 0.85, 0.0, 1.0);
}

vec2 toPattern(vec2 uv) {
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0; // y up, height = 2
  p -= uOffset;
  float c = cos(-uRot);
  float s = sin(-uRot);
  p = mat2(c, s, -s, c) * p;
  return p / uScale;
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
  return starlight(p);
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
  return 1.0 - smoothstep(0.55, 1.0, length(d));
}

// Quiet, darker zones under the time and complications. uv: x right, y down.
float calmMask(vec2 uv) {
  int o = int(uOverlay + 0.5);
  if (o == 0) return max(ellipse(uv, vec2(0.5, 0.2), vec2(0.55, 0.2)), ellipse(uv, vec2(0.5, 0.06), vec2(0.4, 0.08)));
  if (o == 1) return max(ellipse(uv, vec2(0.5, 0.8), vec2(0.55, 0.2)), ellipse(uv, vec2(0.5, 0.94), vec2(0.4, 0.08)));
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

  float e = 2.0 / uRes.y / uScale;
  float h = field(p);
  float hx = field(p + vec2(e, 0.0));
  float hy = field(p + vec2(0.0, e));

  float k = pow(3.0, (uContrast - 0.5) * 2.0);
  float calm = calmMask(uvd) * 0.8;

  vec3 col;
  if (uUseImage > 0.5) {
    col = imageSample(p).rgb;
    col = clamp((col - 0.5) * k + 0.5, 0.0, 1.0);
  } else {
    float t = clamp((h - 0.5) * k + 0.5, 0.0, 1.0);
    t = mix(t, t * 0.45, calm);
    col = ramp(t);
  }

  // Light: bump normal from the height field.
  vec2 grad = vec2(hx - h, hy - h) / e;
  vec3 n = normalize(vec3(-grad * 0.06, 1.0));
  vec3 L = normalize(vec3(cos(uLightAngle), sin(uLightAngle), 0.9));
  float diff = dot(n, L);
  float shade = mix(1.0, 0.45 + 0.75 * diff, uLight);
  vec3 R = reflect(-L, n);
  float spec = pow(max(R.z, 0.0), mix(6.0, 80.0, uGloss)) * uGloss * uLight;
  col = col * shade + spec * 0.55 * mix(uStops[3], vec3(1.0), 0.5);

  // Calm zones: darker and flatter.
  col = mix(col, col * 0.32, calm * 0.8);

  // Vignette.
  float v = length((uv - 0.5) * vec2(1.0, 0.9)) * 1.4;
  col *= 1.0 - uVignette * smoothstep(0.35, 1.05, v) * 0.85;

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

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
