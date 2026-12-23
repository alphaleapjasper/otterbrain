#define STEP 0.80
#define TMAX 60.0
#define SUN_SIZE 0.10
#define WRAP 0.10

uniform float uAmp;        // how far the river swings
uniform float uCurve;      // 0: S bend, 1: single bend
uniform float uWide;       // half width of the river
uniform vec3 uGrassA, uGrassB, uBank, uWaterA, uWaterB, uPathC;
uniform float uPath;       // 0: none, 1: park connector, 2: boardwalk, 3: stone quay
uniform float uSpan;       // tile length in world units (z)

const float TILT_S = 0.788;

float river(float z) { // centre line; flat at both ends so tiles join up
  float u = clamp(z / uSpan + 0.5, 0.0, 1.0); float w = sin(PI * u); w *= w;
  return uAmp * mix(1.54 * sin(2.0 * PI * u) * w, w, uCurve);
}
float bankDist(vec2 p) { // < 0 in the water
  float e = 0.05, c = river(p.y), k = (river(p.y + e) - river(p.y - e)) / (2.0 * e);
  return abs(p.x - c) / sqrt(1.0 + k * k) - uWide;
}
float edgeFade(float z) { return smoothstep(0.0, 1.1, uSpan * 0.5 - abs(z)); }

H terrain(vec3 p) {
  float s = bankDist(p.xz), ef = edgeFade(p.z);
  float wob = (vnoise(vec3(p.xz * 2.3, 1.0)) - 0.5) * 0.09 * ef; float sw = s + wob;
  float height;
  vec3 c;
  if (uPath > 2.5) { // granite quay: a straight wall with steps
    height = mix(-0.62, 0.0, smoothstep(-0.015, 0.015, s));
    c = mix(uBank, uPathC, smoothstep(0.02, 0.05, s));
    float slab = min(abs(fract(p.x * 1.9 + floor(p.z * 1.9) * 0.5) - 0.5), abs(fract(p.z * 1.9) - 0.5));
    if (s > 0.16 && s < 1.55) c *= 1.0 - 0.10 * smoothstep(0.47, 0.49, 0.5 - slab + 0.0);
    c = mix(c, uGrassA, smoothstep(1.55, 1.58, s));
  } else {
    height = mix(-0.40, 0.0, smoothstep(-0.13, 0.10, sw)) + (vnoise(vec3(p.xz * 1.1, 4.0)) - 0.5) * 0.05 * ef * smoothstep(0.1, 0.6, s);
    float patchy = smoothstep(0.46, 0.56, fbm(vec3(p.xz * 0.75, 2.0)));
    c = mix(uGrassA, uGrassB, patchy * ef);
    c = mix(uBank, c, smoothstep(0.02, 0.12, sw));
  }
  float side = p.x - river(p.z);
  if (uPath > 0.5 && uPath < 1.5) { // park connector beside the river
    float q = abs(s - 0.92);
    if (side < 0.0) {
      c = mix(c, uPathC * 0.90, smoothstep(0.30, 0.285, q)); c = mix(c, uPathC, smoothstep(0.255, 0.245, q));
      c = mix(c, vec3(1.0), smoothstep(0.022, 0.014, q) * step(0.45, fract(p.z * uSpan / uSpan * 1.4007)));
      height += 0.012 * smoothstep(0.30, 0.27, q);
    }
  }
  if (uPath > 2.5 && s > 1.55) { float patchy = smoothstep(0.46, 0.56, fbm(vec3(p.xz * 0.75, 2.0))); c = mix(c, mix(uGrassA, uGrassB, patchy * ef), 1.0); }
  H h = M((p.y - height) * 0.72, c, 0.03);
  // Water
  float wl = uPath > 2.5 ? -0.30 : -0.15;
  float rip = 0.006 * sin(p.x * 9.0 + sin(p.z * 5.0) * 1.6) * sin(p.z * 11.0 + sin(p.x * 3.0));
  float depth = smoothstep(0.02, -0.75, sw);
  vec3 wc = mix(uWaterA, uWaterB, depth);
  float band = abs(sw + 0.155 + 0.02 * sin(p.z * 3.0 * ef));
  wc = mix(wc, vec3(1.0), 0.80 * smoothstep(0.022, 0.012, band));
  band = abs(sw + 0.27 + 0.03 * sin(p.z * 2.3 * ef + 1.0));
  wc = mix(wc, vec3(1.0), 0.34 * smoothstep(0.016, 0.008, band) * step(0.35, vnoise(vec3(p.z * 2.4, 3.0, 1.0))));
  // Little ripple strokes in midstream
  vec2 g = vec2(p.x * 1.35, p.z * 2.6); g.x += hash1(floor(g.y)) * 3.0; vec2 id = floor(g), f = fract(g) - 0.5; float hh = hash2(id);
  float arc = abs(f.y - 0.12 * cos(f.x * 5.0) + 0.1) ; 
  wc = mix(wc, vec3(1.0), 0.42 * ef * step(0.70, hh) * smoothstep(-0.35, -0.50, sw) * smoothstep(0.050, 0.030, arc) * smoothstep(0.34, 0.26, abs(f.x)));
  H w = M(p.y - wl - rip, wc, 0.55);
  if (w.d < h.d) return w; return h;
}

// Outside an object's circle, return a safe distance instead of working it out.
#define NEAR(px, pz, R) vec3 q = p - vec3(px, 0.0, pz); float bd = length(q.xz) - (R); if (bd > 0.18) { h.d = min(h.d, bd); } else

H leafy(vec3 q, float d, vec3 a, vec3 b, float amt) {
  float n = vnoise(q * 7.5); float n2 = vnoise(q * 15.0 + 5.0);
  d -= amt * (n * 0.7 + n2 * 0.3 - 0.4);
  return M(d * 0.72, mix(a, b, smoothstep(0.30, 0.75, n * 0.75 + n2 * 0.25)), 0.04);
}
H rainTree(vec3 q, float s, float seed) {
  q /= s; q.xz = rot(seed * 6.28) * q.xz;
  vec3 bark = hex(0x8a6248);
  float t = sdCap(q, vec3(0.0), vec3(0.03, 0.62, 0.0), 0.095, 0.070);
  t = smin(t, sdCap(q, vec3(0.03, 0.55, 0.0), vec3(0.34, 0.98, 0.08), 0.055, 0.035), 0.05);
  t = smin(t, sdCap(q, vec3(0.03, 0.55, 0.0), vec3(-0.30, 1.00, -0.12), 0.055, 0.035), 0.05);
  H h = M(t, bark, 0.05);
  float c = sdEll(q - vec3(0.0, 1.16, 0.0), vec3(0.62, 0.30, 0.58));
  c = smin(c, sdEll(q - vec3(0.42, 1.06, 0.14), vec3(0.42, 0.24, 0.40)), 0.08);
  c = smin(c, sdEll(q - vec3(-0.42, 1.08, -0.10), vec3(0.44, 0.25, 0.42)), 0.08);
  c = smin(c, sdEll(q - vec3(-0.08, 1.04, 0.44), vec3(0.40, 0.22, 0.34)), 0.08);
  float v = hash1(seed * 17.0);
  vec3 a = mix(hex(0x2c8a4d), hex(0x3f9a45), v), b = mix(hex(0x5dbb57), hex(0x86c94f), v);
  h = U(h, leafy(q + seed, c, a, b, 0.085)); h.d *= s; return h;
}
H roundTree(vec3 q, float s, float seed) {
  q /= s; H h = M(sdCap(q, vec3(0.0), vec3(0.0, 0.50, 0.0), 0.065, 0.050), hex(0x8a6248), 0.05);
  float c = smin(sdEll(q - vec3(0.0, 0.82, 0.0), vec3(0.38, 0.42, 0.38)), sdEll(q - vec3(0.14, 0.64, 0.10), vec3(0.28, 0.24, 0.28)), 0.08);
  float v = hash1(seed * 31.0);
  h = U(h, leafy(q + seed * 3.0, c, mix(hex(0x1f7f55), hex(0x4aa03f), v), mix(hex(0x43ab6a), hex(0x9ad052), v), 0.075)); h.d *= s; return h;
}
H bush(vec3 q, float s, float seed) {
  q /= s; float c = smin(sdEll(q - vec3(0.0, 0.12, 0.0), vec3(0.28, 0.22, 0.24)), sdEll(q - vec3(0.24, 0.08, 0.05), vec3(0.20, 0.16, 0.19)), 0.06);
  H h = leafy(q + seed, c, hex(0x2f8f4e), hex(0x74c45a), 0.05);
  float n = vnoise(q * 13.0 + seed * 9.0);
  if (seed > 0.5) h.c = mix(h.c, mix(hex(0xff5d86), hex(0xffc629), step(0.75, seed)), smoothstep(0.74, 0.78, n));
  h.d *= s; return h;
}
H palm(vec3 q, float s, float seed) {
  q /= s; q.xz = rot(seed * 6.28) * q.xz;
  vec2 t = sdBezier(q, vec3(0.0), vec3(0.04, 0.8, 0.0), vec3(0.24, 1.42, 0.0));
  H h = M(t.x - mix(0.070, 0.042, t.y) - 0.006 * sin(t.y * 60.0), hex(0xa98058), 0.05);
  vec3 c = q - vec3(0.24, 1.42, 0.0); float an = atan(c.z, c.x), k = 2.0 * PI / 9.0; float id = floor(an / k + 0.5);
  vec3 f = c; f.xz = rot(id * k) * f.xz; float droop = 0.05 * hash1(id + seed);
  vec2 fr = sdBezier(vec3(f.x, f.y, f.z), vec3(0.0), vec3(0.32, 0.26 + droop, 0.0), vec3(0.72, -0.18 + droop, 0.0));
  float w = 0.095 * sin(PI * clamp(fr.y * 0.92 + 0.08, 0.0, 1.0));
  float leaf = max(length(vec2(max(abs(f.z) - w, 0.0), 0.0)) , 0.0);
  float d = max(sdBox2(vec2(f.z, sqrt(max(fr.x * fr.x - f.z * f.z, 0.0))), vec2(w, 0.012)), leaf - 0.01);
  h = U(h, M(d * 0.55, mix(hex(0x2f9150), hex(0x7cc557), fr.y), 0.12));
  h = U(h, M(min(sdSphere(c - vec3(0.07, -0.06, 0.05), 0.062), sdSphere(c - vec3(-0.05, -0.07, -0.05), 0.062)), hex(0xffa726), 0.2));
  h.d *= s; return h;
}
H mangrove(vec3 q, float s, float seed) {
  q /= s; q.xz = rot(seed * 6.28) * q.xz; vec3 bark = hex(0x8c6a55);
  float t = sdCap(q, vec3(0.0, 0.42, 0.0), vec3(0.02, 0.95, 0.0), 0.060, 0.045);
  float an = atan(q.z, q.x), k = 2.0 * PI / 7.0; float id = floor(an / k + 0.5); vec3 f = q; f.xz = rot(id * k) * f.xz;
  vec2 r = sdBezier(f, vec3(0.02, 0.56 - 0.1 * hash1(id), 0.0), vec3(0.26, 0.52, 0.0), vec3(0.38 + 0.08 * hash1(id + 4.0), -0.30, 0.0));
  t = smin(t, r.x - mix(0.030, 0.020, r.y), 0.03);
  H h = M(t * 0.8, bark, 0.06);
  float c = smin(sdEll(q - vec3(0.0, 1.12, 0.0), vec3(0.48, 0.32, 0.46)), sdEll(q - vec3(0.30, 0.96, 0.18), vec3(0.32, 0.23, 0.30)), 0.08);
  c = smin(c, sdEll(q - vec3(-0.30, 0.98, -0.10), vec3(0.34, 0.24, 0.32)), 0.08);
  float v = hash1(seed * 13.0);
  h = U(h, leafy(q + seed * 5.0, c, mix(hex(0x14694a), hex(0x2a8447), v), mix(hex(0x2f9c62), hex(0x77bd4d), v), 0.075)); h.d *= s; return h;
}

// An HDB slab block: void deck, corridors, painted end wall with its number.
H hdb(vec3 q, float w, float floors, vec3 paint, vec3 paint2, vec4 decal, float seed) {
  float fh = 0.30, base = 0.36, H0 = base + floors * fh, dep = 0.42;
  vec3 wall = hex(0xfdf8ee);
  vec3 b = q - vec3(0.0, H0 * 0.5, 0.0);
  float box = sdBox(b, vec3(w, H0 * 0.5, dep), 0.02);
  float d = box; vec3 c = wall; float glow = 0.0, gloss = 0.08;
  if (box < 0.3) {
    float endW = 0.46; float xl = q.x + w; // distance from the left end
    bool corridor = xl > endW && xl < 2.0 * w - 0.12;
    float fy = q.y - base; float fid = floor(fy / fh); float ly = fy - fid * fh;
    // Void deck: open ground floor on pillars
    float vd = sdBox(q - vec3(endW * 0.5, 0.10, 0.0), vec3(w - endW * 0.5 - 0.10, 0.20, dep + 0.1), 0.01);
    float px = mod(q.x + 0.21, 0.42) - 0.21; float pil = sdBox(vec3(px, q.y - 0.18, abs(q.z) - dep + 0.07), vec3(0.035, 0.2, 0.045), 0.008);
    d = max(d, -max(vd, -min(pil, abs(q.z) - 0.10)));
    if (q.y < 0.31 && q.z < dep - 0.012 && q.z > 0.09 && corridor) c = mix(paint, wall, 0.30);
    // Corridors cut into the front, one per floor
    if (fid >= 0.0 && fid < floors) {
      float cut = max(max(abs(ly - 0.185) - 0.080, abs(q.z - dep) - 0.085), max(endW - xl, xl - 2.0 * w + 0.12));
      d = max(d, -cut);
      if (corridor) {
        if (ly < 0.105) c = (mod(fid, 3.0) < 0.5) ? paint : wall;
        if (q.z < dep - 0.06) { // back wall of the corridor: doors and windows
          float cell = 0.36; float cx = xl - endW; float cid = floor(cx / cell); float lx = cx - (cid + 0.5) * cell;
          float win = sdBox2(vec2(lx + 0.055, ly - 0.19), vec2(0.070, 0.052)); float door = sdBox2(vec2(lx - 0.105, ly - 0.165), vec2(0.036, 0.075));
          float rh = hash2(vec2(cid, fid) + seed * 9.0);
          c = hex(0xf3ead9);
          if (win < 0.0) { c = hex(0x3a7d8c); gloss = 0.6; if (rh > 0.38) glow = uNight * 1.6; }
          if (glow > 0.0) c = mix(hex(0xffc46b), hex(0xffe3a6), hash1(rh * 9.0));
          if (door < 0.0) c = mix(paint2, hex(0x5a7d86), step(0.6, rh));
        }
        float col = abs(mod(xl - endW, 0.72) - 0.36); 
        d = min(d, max(max(0.36 - col - 0.022, abs(q.z - dep + 0.05) - 0.045), max(-fy, fy - floors * fh)));
      }
    }
    if (xl <= endW + 0.004 || xl >= 2.0 * w - 0.12) { // painted ends
      if (q.y > base - 0.06) c = paint;
      float st = abs(xl - endW * 0.5);
      if (q.z > dep - 0.03 && xl < endW && q.y < H0 - 0.05 && decal.z > 0.0) {
        vec2 uvd = vec2((xl - endW * 0.5) / 0.44 + 0.5, (q.y - (H0 - 0.33)) / 0.44 + 0.5);
        if (all(greaterThan(uvd, vec2(0.0))) && all(lessThan(uvd, vec2(1.0)))) c = mix(c, vec3(1.0), texture(uDecal, decal.xy + uvd * decal.zw).r);
      }
      if (q.y < H0 - 0.62 && st < 0.030 && fid >= 0.0 && abs(ly - 0.16) < 0.085 && q.z > dep - 0.05) { c = hex(0x3a7d8c); gloss = 0.6; if (hash1(fid + seed) > 0.4) { glow = uNight * 1.4; if (glow > 0.0) c = hex(0xffd68a); } }
    }
    if (q.y > H0 - 0.012) c = hex(0xe6dfd0);
  }
  H h = H(d * 0.9, c, gloss, glow);
  // Roof: parapet cap, water tank, lift tower
  h = U(h, M(sdBox(q - vec3(0.0, H0 + 0.012, 0.0), vec3(w + 0.025, 0.026, dep + 0.025), 0.012), paint2, 0.08));
  h = U(h, M(sdBox(q - vec3(w * 0.42, H0 + 0.12, -0.05), vec3(0.24, 0.12, 0.17), 0.02), wall, 0.08));
  h = U(h, M(sdBox(q - vec3(-w * 0.50, H0 + 0.16, -0.08), vec3(0.17, 0.17, 0.17), 0.02), paint, 0.08));
  return h;
}

// A row of shophouses: five-foot way, louvred shutters, tiled roofs.
H shophouses(vec3 q, float n, float seed) {
  float uw = 0.86, hw = n * uw * 0.5, wallH = 1.62, dep = 0.46;
  float id = clamp(floor((q.x + hw) / uw), 0.0, n - 1.0); float lx = q.x + hw - (id + 0.5) * uw;
  float r = hash1(id * 3.1 + seed * 7.0);
  vec3 pal[6] = vec3[6](hex(0xffb4a2), hex(0x8fd3c1), hex(0xffd97a), hex(0x8ec5f0), hex(0xf7a8c0), hex(0xbfe08a));
  vec3 c = pal[int(mod(id + floor(seed * 6.0), 6.0))]; vec3 trim = hex(0xfffaf0), shut = mix(hex(0x1e6d6a), hex(0x2a5fa8), step(0.5, r));
  if (mod(id, 3.0) == 1.0) shut = hex(0xb8443a);
  float vary = 0.05 * r;
  float box = sdBox(q - vec3(0.0, wallH * 0.5, 0.0), vec3(hw, wallH * 0.5, dep), 0.012);
  float d = box, glow = 0.0, gloss = 0.08;
  // Five-foot way
  float cut = max(max(abs(lx) - 0.335, abs(q.z - dep) - 0.20), max(-q.y, q.y - 0.46 - 0.09 * sqrt(max(0.0, 1.0 - lx * lx / 0.115))));
  d = max(d, -cut);
  if (q.z < dep - 0.05 && q.y < 0.58) { c = mix(c, hex(0xfff3dc), 0.4); if (abs(lx) < 0.16 && q.y < 0.44) { c = shut; if (uNight > 0.5) { c = hex(0xffc46b); glow = 1.4; } } }
  else {
    float wx = abs(lx) < 0.12 ? lx : abs(lx) - 0.235; vec2 w = vec2(wx, (q.y - 1.06) * 0.80);
    float win = max(sdBox2(w, vec2(0.082, 0.165)), 0.0); float arch = length(vec2(w.x, max(w.y - 0.10, 0.0))) - 0.086;
    if (q.z > dep - 0.05) {
      if (arch < 0.022 && w.y > -0.19 && w.y < 0.21) c = trim;
      if (arch < 0.0 && w.y > -0.165) { c = shut * (0.80 + 0.34 * step(0.5, fract(q.y * 20.0))); d += 0.012; if (uNight > 0.5 && hash2(vec2(id, floor(lx * 4.0)) + seed) > 0.45) { c = hex(0xffd68a); glow = 1.3; } }
      if (abs(q.y - 0.665) < 0.026 || abs(q.y - 1.50) < 0.036) { c = trim; d -= 0.012; }
      if (abs(abs(lx) - uw * 0.5) < 0.040) { c = trim; d -= 0.010; }
    }
  }
  H h = H(d * 0.8, c, gloss, glow);
  // Roof
  vec3 rf = q - vec3(0.0, wallH + 0.02 + vary * 0.0, 0.0);
  float slope = (rf.y - (0.34 - abs(rf.z) * 0.60)) * 0.86;
  float tile = 0.012 * sin(q.x * 44.0);
  float roof = max(max(slope + tile, abs(rf.x) - hw - 0.02), max(-rf.y, abs(rf.z) - dep - 0.10));
  h = U(h, M(roof * 0.75, mix(hex(0xc9573a), hex(0xe07a50), 0.5 + 0.5 * sin(q.x * 44.0)), 0.08));
  h = U(h, M(sdBox(vec3(lx - uw * 0.5 * sign(lx), rf.y - 0.34 + abs(rf.z) * 0.60 - 0.02, rf.z), vec3(0.028, 0.050, dep + 0.10), 0.01) * 0.75, trim, 0.08));
  return h;
}

H bumboat(vec3 q, float a) {
  q.y += 0.23; q.xz = rot(a) * q.xz; float taper = 1.0 - 0.45 * smoothstep(0.35, 0.95, abs(q.x));
  float sheer = 0.12 * pow(abs(q.x), 2.0);
  float hull = smax(sdEll(q - vec3(0.0, 0.16, 0.0), vec3(0.98, 0.36, 0.36)), q.y - 0.20 - sheer, 0.02);
  hull = max(hull, -sdBox(q - vec3(0.0, 0.24 + sheer, 0.0), vec3(0.72 * taper + 0.05, 0.07, 0.22 * taper), 0.04));
  vec3 c = q.y > 0.12 + sheer ? hex(0xd2402f) : (q.y > 0.075 + sheer ? hex(0xfff3dc) : hex(0x1f7a5c));
  vec2 e = vec2(abs(q.x) - 0.74, q.y - 0.165 - sheer); float ey = length(e); if (ey < 0.062) c = ey < 0.030 ? hex(0x1b1513) : vec3(1.0);
  H h = M(hull * 0.8, c, 0.3);
  h = U(h, M(sdBox(q - vec3(0.02, 0.60 + 0.03 * cos(q.x * 2.4), 0.0), vec3(0.44, 0.022, 0.27), 0.015), hex(0xffc629), 0.15));
  vec3 a4 = vec3(abs(q.x - 0.02) - 0.38, q.y - 0.42, abs(q.z) - 0.21);
  h = U(h, M(sdCyl(a4, 0.19, 0.016, 0.004), hex(0x8a6248), 0.1));
  if (uNight > 0.5) { H l = M(sdSphere(q - vec3(0.02, 0.51, 0.0), 0.05), hex(0xffd68a), 0.0); l.e = 3.0; h = U(h, l); }
  return h;
}
H lamp(vec3 q) {
  H h = M(min(sdCyl(q - vec3(0.0, 0.42, 0.0), 0.42, 0.018, 0.004), sdCyl(q - vec3(0.0, 0.03, 0.0), 0.03, 0.045, 0.01)), hex(0x1d4a45), 0.3);
  H b = M(sdSphere(q - vec3(0.0, 0.89, 0.0), 0.068), hex(0xfff1c9), 0.2); b.e = mix(0.25, 3.2, uNight); return U(h, b);
}
H bench(vec3 q, float a) {
  q.xz = rot(a) * q.xz; float d = min(sdBox(q - vec3(0.0, 0.15, 0.0), vec3(0.24, 0.018, 0.075), 0.01), sdBox(q - vec3(0.0, 0.25, -0.075), vec3(0.24, 0.055, 0.014), 0.01));
  H h = M(d, hex(0xd98a4e), 0.15); h = U(h, M(sdBox(vec3(abs(q.x) - 0.18, q.y - 0.07, q.z), vec3(0.018, 0.075, 0.065), 0.006), hex(0x1d4a45), 0.2)); return h;
}
H rock(vec3 q, float s, float seed) { q /= s; float d = sdEll(q - vec3(0.0, 0.03, 0.0), vec3(0.24, 0.16, 0.20)) - 0.05 * (vnoise(q * 5.0 + seed * 20.0) - 0.5); return M(d * 0.8 * s, mix(hex(0xb9c2bd), hex(0xdde2da), vnoise(q * 3.0 + seed)), 0.08); }
H lily(vec3 q, float s, float seed) {
  q.y += 0.145; q /= s; q.xz = rot(seed * 6.28) * q.xz; float an = atan(q.z, q.x), r = length(q.xz);
  float pad = max(sdCyl(q, 0.012, 0.22, 0.008), 0.020 - abs(q.z) + min(-q.x, 0.0) * 0.0 - step(q.x, 0.0)); 
  float notch = max(-(abs(q.z) - q.x * 0.35), -q.x); pad = max(sdCyl(q, 0.012, 0.22, 0.008), notch * -1.0 * step(0.0, q.x) - 1e3 * step(q.x, 0.0));
  vec3 c = mix(hex(0x3fae6a), hex(0x8fd86b), smoothstep(0.08, 0.22, r)) ; c *= 1.0 - 0.10 * smoothstep(0.90, 1.0, cos(an * 9.0));
  H h = M(pad * 0.7, c, 0.25);
  if (seed > 0.45) { vec3 f = q - vec3(-0.05, 0.05, 0.02); float k = 2.0 * PI / 7.0; float id = floor(atan(f.z, f.x) / k + 0.5); vec3 g = f; g.xz = rot(id * k) * g.xz;
    h = U(h, M(sdEll(g - vec3(0.062, 0.028, 0.0), vec3(0.068, 0.050, 0.032)) * 0.8, mix(hex(0xff6f9f), hex(0xffd3e0), smoothstep(0.0, 0.10, f.y)), 0.2)); h = U(h, M(sdSphere(f - vec3(0.0, 0.05, 0.0), 0.030), hex(0xffc629), 0.2)); }
  h.d *= s; return h;
}
H reeds(vec3 q, float s, float seed) {
  q.y += 0.12; q /= s; float g = 0.085; vec2 id = floor(q.xz / g + 0.5); id = clamp(id, vec2(-2.0), vec2(2.0)); float r = hash2(id + seed * 11.0);
  vec3 f = q; f.xz -= id * g + (r - 0.5) * 0.04; float hgt = 0.38 + 0.28 * r; vec3 tip = vec3((r - 0.5) * 0.16, hgt, (hash2(id + 3.0) - 0.5) * 0.10);
  H h = M(sdCap(f, vec3(0.0), tip, 0.014, 0.006), mix(hex(0x4c9f45), hex(0xa5cf5a), r), 0.08);
  if (r > 0.55) h = U(h, M(sdCap(f, tip * 0.84, tip * 1.10, 0.026, 0.022), hex(0x8a5a36), 0.05));
  h.d *= 0.75 * s; return h;
}
// Boardwalk following the river on one side
H boardwalk(vec3 p, float sideSign, float off, float z0, float z1) {
  float c = river(p.z) + sideSign * (uWide + off); vec3 q = vec3((p.x - c) * 0.94, p.y, p.z);
  float zc = clamp(p.z, z0, z1); float plank = abs(fract(p.z * 5.0) - 0.5);
  float d = max(sdBox(vec3(q.x, q.y - 0.17, 0.0), vec3(0.30, 0.026, 1.0), 0.008), abs(p.z - (z0 + z1) * 0.5) - (z1 - z0) * 0.5);
  H h = M(d * 0.85, hex(0xc98d5a) * (0.86 + 0.22 * hash1(floor(p.z * 5.0))) * (1.0 - 0.45 * smoothstep(0.455, 0.490, plank)), 0.08);
  vec3 r = vec3(abs(q.x) - 0.285, q.y, mod(p.z, 0.62) - 0.31);
  float post = max(sdBox(r - vec3(0.0, 0.16, 0.0), vec3(0.022, 0.40, 0.022), 0.006), abs(p.z - (z0 + z1) * 0.5) - (z1 - z0) * 0.5);
  float rail = max(length(vec2(r.x, r.y - 0.52)) - 0.018, abs(p.z - (z0 + z1) * 0.5) - (z1 - z0) * 0.5); rail = min(rail, max(length(vec2(r.x, r.y - 0.36)) - 0.011, abs(p.z - (z0 + z1) * 0.5) - (z1 - z0) * 0.5));
  h = U(h, M(min(post, rail) * 0.85, hex(0x9a6238), 0.08)); return h;
}
// Arched footbridge across the river
H bridge(vec3 p, float z, vec3 paint) {
  vec3 q = p - vec3(river(z), 0.0, z); float hw = uWide + 0.42; if (abs(q.x) > hw + 0.5) return FAR;
  float arch = 0.36 * (1.0 - q.x * q.x / (hw * hw)) + 0.02;
  float ends = abs(q.x) - hw;
  float deck = max(max(abs(q.y - arch) - 0.040, abs(q.z) - 0.25), ends);
  H h = M(deck * 0.75, hex(0xf3e6cd), 0.08);
  vec3 r = vec3(mod(q.x, 0.24) - 0.12, q.y - arch, abs(q.z) - 0.235);
  float rail = max(min(length(r.yz - vec2(0.25, 0.0)) - 0.024, max(sdBox2(r.xz, vec2(0.012)) , abs(r.y - 0.12) - 0.13)), ends);
  h = U(h, M(rail * 0.75, paint, 0.15)); return h;
}
// Covered walkway: thin roof on slim posts
H linkway(vec3 q, float len, float a) {
  q.xz = rot(a) * q.xz; H h = M(sdBox(q - vec3(0.0, 0.42, 0.0), vec3(len, 0.022, 0.20), 0.012), hex(0x2f7de1), 0.2);
  vec3 r = vec3(mod(q.x + 0.3, 0.6) - 0.3, q.y - 0.20, abs(q.z) - 0.15);
  h = U(h, M(max(sdCyl(r, 0.21, 0.016, 0.003), abs(q.x) - len), vec3(0.95), 0.2)); return h;
}
H playground(vec3 q, float a) {
  q.xz = rot(a) * q.xz;
  H h = M(sdCyl(q - vec3(0.0, 0.010, 0.0), 0.034, 0.86, 0.008), hex(0xffb070), 0.05);
  h = U(h, M(sdCyl(q - vec3(0.16, 0.016, -0.14), 0.036, 0.44, 0.008), hex(0x5cc3e6), 0.05));
  vec3 t = q - vec3(-0.24, 0.0, -0.14); vec3 r = vec3(abs(t.x) - 0.15, t.y - 0.30, abs(t.z) - 0.15);
  h = U(h, M(sdCyl(r, 0.31, 0.026, 0.006), hex(0xffc629), 0.25)); h = U(h, M(sdBox(t - vec3(0.0, 0.32, 0.0), vec3(0.18, 0.022, 0.18), 0.01), hex(0xffc629), 0.2));
  h = U(h, M(sdCone(t - vec3(0.0, 0.74, 0.0), 0.12, 0.26, 0.012), hex(0xe0405e), 0.2));
  vec3 s = t - vec3(0.44, 0.17, 0.0); s.xy = rot(-0.60) * s.xy; float sl = max(sdBox(s, vec3(0.32, 0.045, 0.10), 0.02), -sdBox(s - vec3(0.0, 0.055, 0.0), vec3(0.36, 0.05, 0.072), 0.01));
  h = U(h, M(sl, hex(0x1fa37a), 0.35));
  vec3 g = q - vec3(0.10, 0.0, 0.46); g.y -= 0.10; h = U(h, M(sdEll(g, vec3(0.15, 0.085, 0.075)), hex(0xff7f50), 0.3)); h = U(h, M(sdCyl(g + vec3(0.0, 0.07, 0.0), 0.05, 0.018, 0.004), hex(0x24303a), 0.3));
  return h;
}
H court(vec3 q, float a) {
  q.xz = rot(a) * q.xz; float d = sdBox(q - vec3(0.0, 0.016, 0.0), vec3(0.95, 0.036, 0.50), 0.006); vec3 c = hex(0x36a26f);
  vec2 k = abs(q.xz); float l = min(abs(sdBox2(q.xz, vec2(0.84, 0.39))), min(abs(k.x - 0.30) + step(0.39, k.y), abs(q.z) + step(k.x, 0.30) + step(0.84, k.x))); l = min(l, abs(sdBox2(q.xz, vec2(0.84, 0.31))) + step(0.84, k.x));
  c = mix(c, vec3(1.0), smoothstep(0.016, 0.009, l)); H h = M(d, c, 0.05);
  h = U(h, M(sdBox(q - vec3(0.0, 0.17, 0.0), vec3(0.006, 0.075, 0.42), 0.003), hex(0xf4fffd), 0.05)); h = U(h, M(sdCyl(vec3(q.x, q.y - 0.12, abs(q.z) - 0.43), 0.13, 0.013, 0.003), hex(0x24303a), 0.2)); return h;
}
H umbrella(vec3 q, vec3 paint) {
  H h = M(sdCyl(q - vec3(0.0, 0.28, 0.0), 0.28, 0.012, 0.003), hex(0xfffaf0), 0.2); float an = atan(q.z, q.x);
  float c = max(sdCone(q - vec3(0.0, 0.53, 0.0), 0.085, 0.31, 0.02), -sdCone(q - vec3(0.0, 0.500, 0.0), 0.085, 0.31, 0.02));
  h = U(h, M(c * 0.8, mix(paint, hex(0xfffaf0), step(0.0, sin(an * 4.0))), 0.1)); h = U(h, M(sdCyl(q - vec3(0.0, 0.17, 0.0), 0.012, 0.13, 0.006), hex(0xc98d5a), 0.1));
  float k = 2.0 * PI / 3.0; float id = floor(an / k + 0.5); vec3 s = q; s.xz = rot(id * k) * s.xz; h = U(h, M(sdCyl(s - vec3(0.23, 0.06, 0.0), 0.06, 0.055, 0.012), paint, 0.1)); return h;
}
H heron(vec3 q, float a) {
  q.y += 0.12; q.xz = rot(a) * q.xz; vec3 grey = hex(0x8fa9b8);
  H h = M(sdEll(q - vec3(0.0, 0.40, 0.0), vec3(0.150, 0.085, 0.080)), grey, 0.1); vec2 n = sdBezier(q, vec3(0.10, 0.43, 0.0), vec3(0.24, 0.52, 0.0), vec3(0.13, 0.66, 0.0)); h = sU(h, M(n.x - 0.024, hex(0xf4f7f6), 0.1), 0.03);
  h = U(h, M(sdEll(q - vec3(0.15, 0.68, 0.0), vec3(0.045, 0.033, 0.032)), hex(0xf4f7f6), 0.1)); h = U(h, M(sdCap(q, vec3(0.18, 0.68, 0.0), vec3(0.32, 0.66, 0.0), 0.014, 0.004), hex(0xffb43a), 0.2));
  h = U(h, M(min(sdCap(q, vec3(0.02, 0.34, 0.025), vec3(0.03, 0.0, 0.03), 0.010, 0.008), sdCap(q, vec3(-0.02, 0.34, -0.025), vec3(-0.03, 0.0, -0.03), 0.010, 0.008)), hex(0x4a5a5e), 0.1)); return h;
}
H hut(vec3 q, float a) { // lookout pod on stilts
  q.xz = rot(a) * q.xz; vec3 wd = hex(0xb97b48);
  H h = M(sdBox(q - vec3(0.0, 0.62, 0.0), vec3(0.42, 0.028, 0.36), 0.01), wd, 0.08); vec3 r = vec3(abs(q.x) - 0.36, q.y, abs(q.z) - 0.30);
  h = U(h, M(sdCyl(r - vec3(0.0, 0.55, 0.0), 0.62, 0.026, 0.005), hex(0x8a5a36), 0.08));
  float rail = sdBox(vec3(abs(q.x) - 0.40, q.y - 0.82, q.z), vec3(0.012, 0.022, 0.34), 0.006); rail = min(rail, sdBox(vec3(q.x, q.y - 0.82, abs(q.z) - 0.34), vec3(0.40, 0.022, 0.012), 0.006)); h = U(h, M(rail, wd, 0.08));
  float rf = max(max(abs(q.x) * 0.55 + q.y - 1.42, 1.13 - q.y), abs(q.z) - 0.46) * 0.8; h = U(h, M(rf, hex(0x3f8f6a) * (0.85 + 0.2 * step(0.5, fract(q.z * 8.0))), 0.08));
  float steps = 1e5; for (int i = 0; i < 5; i++) steps = min(steps, sdBox(q - vec3(0.0, 0.52 - float(i) * 0.11, 0.44 + float(i) * 0.075), vec3(0.13, 0.012, 0.045), 0.004)); h = U(h, M(steps, wd, 0.08)); return h;
}

H bus(vec3 q, float a, vec3 paint) {
  q.xz = rot(a) * q.xz; float d = sdBox(q - vec3(0.0, 0.25, 0.0), vec3(0.46, 0.20, 0.15), 0.045); vec3 c = paint; float g = 0.45, e = 0.0;
  if (q.y > 0.27 && q.y < 0.385 && abs(q.x) < 0.42) { c = hex(0x2b4a57); g = 0.8; if (abs(abs(fract(q.x * 4.6) - 0.5) - 0.5) < 0.05) c = paint; else if (uNight > 0.5) { c = hex(0xffe3a6); e = 1.2; } }
  if (q.y < 0.15) c = vec3(0.95); H h = H(d, c, g, e);
  vec3 w = vec3(abs(q.x) - 0.28, q.y - 0.065, abs(q.z) - 0.135); return U(h, M(max(length(w.xy) - 0.066, abs(w.z) - 0.022), hex(0x1b2226), 0.2));
}
H road(vec3 p, float x, float wd) { // runs the full tile so it joins up
  float q = abs(p.x - x); vec3 c = mix(hex(0x5f6f78), hex(0xe8ddc8), smoothstep(wd - 0.07, wd - 0.06, q)); c = mix(c, vec3(1.0), smoothstep(0.024, 0.016, q) * step(0.5, fract(p.z * 1.4007)));
  return M(max(p.y - 0.024 - 0.02 * step(wd - 0.065, q), q - wd) * 0.8, c, 0.05);
}
H flat_(vec3 q, float r, vec3 c) { return M(sdCyl(q - vec3(0.0, 0.0, 0.0), 0.035, r, 0.01), c, 0.05); }

// Elevated MRT line across the scene (hero picture only).
H viaduct(vec3 p, float z, bool frontOnly) {
  vec3 q = p - vec3(0.0, 0.0, z); vec3 conc = hex(0xe4ddcf);
  H h = M(sdBox2(q.zy - vec2(0.47, 2.18), vec2(0.035, 0.17)) - 0.015, hex(0xf5efe2), 0.08); if (abs(q.y - 2.29) < 0.030) h.c = hex(0x1fa37a);
  h = U(h, M(sdBox2(q.zy - vec2(0.0, 1.96), vec2(0.46, 0.10)) - 0.02, conc, 0.08)); if (frontOnly) return h;
  h = U(h, M(sdBox2(q.zy - vec2(-0.47, 2.18), vec2(0.035, 0.17)) - 0.015, hex(0xf5efe2), 0.08));
  vec3 r = vec3(mod(q.x + 2.6, 5.2) - 2.6, q.yz); h = U(h, M(smin(sdBox(r - vec3(0.0, 0.88, 0.0), vec3(0.17, 0.95, 0.20), 0.08), sdBox(r - vec3(0.0, 1.78, 0.0), vec3(0.22, 0.10, 0.44), 0.06), 0.22), conc, 0.08)); return h;
}
H train(vec3 p) {
  float L = 2.05; float id = clamp(floor(p.x / L + 0.5), -1.0, 1.0); vec3 q = p; q.x -= id * L; float end = abs(id) > 0.5 ? smoothstep(0.55, 1.05, q.x * id) * 0.16 : 0.0;
  float d = sdBox(q - vec3(0.0, 0.34, 0.0), vec3(0.985 - end * step(0.34, q.y) , 0.30, 0.27), 0.085); vec3 c = hex(0xfbfdfc); float g = 0.6, e = 0.0; if (q.y < 0.22 && q.y > 0.145) c = hex(0x1fa37a); if (q.y < 0.13) c = hex(0x5f6f78);
  float wx = mod(q.x + 0.21, 0.42) - 0.21; if (q.y > 0.31 && q.y < 0.50) { if (abs(wx) < 0.150 && abs(q.x) < 0.86) { c = hex(0x244b57); g = 0.9; if (uNight > 0.5) { c = hex(0xffe3a6); e = 1.5; } } }
  if (abs(id) > 0.5 && q.x * id > 0.90 && q.y > 0.28) { c = hex(0x1c3a44); g = 0.95; } H h = H(d, c, g, e); return U(h, M(sdBox(vec3(abs(p.x) - L * 0.5, p.y - 0.33, p.z), vec3(0.06, 0.20, 0.20), 0.03), hex(0x5f6f78), 0.2));
}
