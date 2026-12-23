#define STEP 0.92
#define TMAX 14.0
#define SUN_SIZE 0.16
#define WRAP 0.18

// Pose, set from JavaScript (see poses.mjs).
uniform vec3 uHandL, uElbowL, uHandR, uElbowR;
uniform vec3 uHead;       // pitch, yaw, roll
uniform vec3 uBody;       // lean sideways, bob up, squash
uniform vec3 uTail;       // tail tip
uniform float uEyes;      // 0 open, 1 happy, 2 asleep, 3 squeezed shut, 4 blink
uniform vec2 uLook;       // pupils: x, y
uniform float uMouth;     // 0 smile, 1 open laugh, 2 small o, 3 wavy, 4 calm line
uniform float uBrow;      // -1 worried .. 1 raised
uniform int uWear;        // 0 none, 1 cap, 2 glasses, 3 scarf, 4 flower, 5 crown
uniform int uProp;        // 0 none, 1 pencil, 2 paper and red pen, 3 trophy, 4 shell
uniform float uWater;     // > 0: cut the body at this height and add a foam ring
uniform vec3 uTurn;       // whole-body pitch, yaw, roll (floating on its back)

const int FUR = 0x82502f, FUR_D = 0x573220, CREAM = 0xffe9cb, INKY = 0x1b1513;

float arc2(vec2 p, vec2 c, float r, float a0, float a1) { // painted arc, angles from +x
  p -= c; float a = atan(p.y, p.x); a = clamp(a, a0, a1);
  return length(p - r * vec2(cos(a), sin(a)));
}

H limb(vec3 p, vec3 s, vec3 e, vec3 h) {
  float d = smin(sdCap(p, s, e, 0.128, 0.112), sdCap(p, e, h, 0.112, 0.105), 0.06);
  return M(d, hex(FUR), 0.12);
}
H hand(vec3 p, vec3 e, vec3 h) {
  vec3 f = normalize(h - e);
  float d = sdSphere(p - h - f * 0.015, 0.132);
  vec3 side = normalize(cross(f, vec3(0.0, 0.0, 1.0)) + 1e-4);
  for (int i = -1; i <= 1; i++) d = smin(d, sdSphere(p - h - f * (0.098 - 0.022 * abs(float(i))) - side * float(i) * 0.070, 0.052), 0.030);
  return M(d, hex(FUR_D), 0.18);
}

H headShape(vec3 q) {
  // Wide, flat otter skull with full cheeks.
  float d = sdEll(q, vec3(0.640, 0.470, 0.535));
  d = smin(d, sdEll(q - vec3(0.0, -0.16, 0.10), vec3(0.635, 0.350, 0.48)), 0.14);
  vec3 col = hex(FUR);
  vec3 a = vec3(abs(q.x), q.yz);
  // Cream face mask painted from the cheeks down.
  float mask = smoothstep(0.03, -0.03, sdEll(q - vec3(0.0, -0.265, 0.42), vec3(0.47, 0.265, 0.55)));
  col = mix(col, hex(CREAM), mask);
  // Darker crown, like wet fur.
  col = mix(col, hex(FUR_D), 0.35 * smoothstep(0.30, 0.52, q.y));
  // Blush.
  col = mix(col, hex(0xff8f86), 0.62 * smoothstep(0.115, 0.055, length((a - vec3(0.415, -0.125, 0.36)) * vec3(1.0, 1.15, 0.6))));
  H h = M(d, col, 0.12);
  // Ears: small, round and low.
  vec3 e = a - vec3(0.545, 0.235, -0.04);
  float ear = smax(sdEll(e, vec3(0.135, 0.135, 0.085)), -sdEll(e - vec3(0.012, 0.0, 0.085), vec3(0.080, 0.080, 0.055)), 0.02);
  vec3 ec = mix(hex(FUR), hex(0xc97a63), smoothstep(0.09, 0.07, length(e.xy - vec2(0.012, 0.0))) * step(0.0, e.z));
  h = sU(h, M(ear, ec, 0.1), 0.05);
  // Two whisker pads and a chin.
  float pad = sdEll(a - vec3(0.125, -0.155, 0.505), vec3(0.185, 0.140, 0.165));
  float chin = sdEll(q - vec3(0.0, -0.275, 0.44), vec3(0.17, 0.10, 0.14));
  h = sU(h, M(smin(pad, chin, 0.05), hex(CREAM), 0.12), 0.055);
  return h;
}

H face(vec3 q) {
  H h = headShape(q);
  vec3 a = vec3(abs(q.x), q.yz);
  // Mouth
  if (uMouth > 0.5 && uMouth < 1.5) {
    float m = sdEll(q - vec3(0.0, -0.285, 0.565), vec3(0.128, 0.115, 0.16));
    m = smax(m, q.y + 0.232, 0.03);
    h.d = smax(h.d, -m, 0.018);
    if (m < 0.012) { h.c = hex(0x7c1f2c); h.g = 0.3; }
    H tongue = M(sdEll(q - vec3(0.0, -0.375, 0.545), vec3(0.088, 0.058, 0.105)), hex(0xff7f86), 0.35);
    h = U(h, tongue);
  } else if (uMouth > 1.5 && uMouth < 2.5) {
    float m = sdEll(q - vec3(0.0, -0.295, 0.60), vec3(0.050, 0.060, 0.10));
    h.d = smax(h.d, -m, 0.012);
    if (m < 0.010) { h.c = hex(0x7c1f2c); h.g = 0.3; }
  } else if (q.z > 0.3) {
    float line;
    if (uMouth > 3.5) line = length(vec2(max(a.x - 0.075, 0.0), q.y + 0.282));
    else if (uMouth > 2.5) line = abs(q.y + 0.290 - 0.020 * sin(q.x * 42.0)) + step(0.115, a.x);
    else line = min(arc2(a.xy, vec2(0.082, -0.232), 0.074, -PI, -0.25), length(vec2(q.x, max(abs(q.y + 0.175) - 0.055, 0.0))));
    float ink = smoothstep(0.0150, 0.0105, line);
    h.c = mix(h.c, hex(0x4a2a22), ink);
    h.d += ink * 0.006;
  }
  // Freckles where whiskers grow
  if (q.z > 0.3) {
    float fr = min(length(a.xy - vec2(0.185, -0.135)), min(length(a.xy - vec2(0.225, -0.180)), length(a.xy - vec2(0.170, -0.195))));
    h.c = mix(h.c, hex(0xb98a63), smoothstep(0.0145, 0.0095, fr));
  }
  // Nose
  vec3 n = q - vec3(0.0, -0.045, 0.655);
  float nose = sdEll(n, vec3(0.122, 0.080, 0.075));
  nose = smin(nose, sdEll(n - vec3(0.0, -0.045, -0.012), vec3(0.060, 0.055, 0.055)), 0.05);
  h = U(h, M(nose, hex(INKY), 0.72));
  // Eyes
  if (uEyes < 0.5) {
    vec3 c = vec3(0.262, 0.065, 0.452);
    vec3 e = a - c; float sx = sign(q.x);
    h = U(h, M(sdEll(e, vec3(0.096, 0.116, 0.062)), hex(0x120d0b), 0.0));
    vec2 lk = vec2(uLook.x * sx, uLook.y) * 0.02;
    float hl = sdEll(vec3(q.x - sx * c.x, e.yz) - vec3(-0.030 + uLook.x * 0.02, 0.048 + lk.y, 0.050), vec3(0.027, 0.030, 0.016));
    hl = min(hl, sdEll(vec3(q.x - sx * c.x, e.yz) - vec3(0.034 + uLook.x * 0.02, -0.044 + lk.y, 0.048), vec3(0.0125, 0.0135, 0.010)));
    H w = M(hl, vec3(1.0), 0.0); w.e = 0.55; h = U(h, w);
  } else if (q.z > 0.1) {
    vec2 e = a.xy - vec2(0.262, 0.055); float l = 1.0;
    if (uEyes < 1.5) l = arc2(e, vec2(0.0, -0.045), 0.088, 0.35, PI - 0.35);
    else if (uEyes < 2.5) l = arc2(e, vec2(0.0, 0.055), 0.085, -PI + 0.35, -0.35);
    else if (uEyes < 3.5) { vec2 z = vec2(e.x + 0.055, abs(e.y)); vec2 dir = normalize(vec2(0.115, 0.075)); float k = clamp(dot(z, dir), 0.0, 0.135); l = length(z - dir * k); }
    else l = length(vec2(max(abs(e.x) - 0.075, 0.0), e.y + 0.01));
    float ink = smoothstep(0.0225, 0.0170, l);
    h.c = mix(h.c, hex(INKY), ink); h.d += ink * 0.007;
  }
  // Brows
  if (abs(uBrow) > 0.05) {
    float tilt = uBrow < 0.0 ? 0.045 : 0.0;
    vec3 b0 = vec3(0.185, 0.235 + tilt + max(uBrow, 0.0) * 0.03, 0.475), b1 = vec3(0.315, 0.235 - tilt * 0.6 + max(uBrow, 0.0) * 0.02, 0.425);
    h = U(h, M(sdCap(a, b0, b1, 0.020, 0.015), hex(0x4a2817), 0.1));
  }
  // Whiskers
  for (int i = 0; i < 3; i++) {
    float f = float(i) - 1.0;
    vec3 w0 = vec3(0.235, -0.165 - f * 0.032, 0.535), w1 = vec3(0.560, -0.185 - f * 0.105, 0.575);
    h = U(h, M(sdCap(a, w0, w1, 0.0056, 0.0026), hex(0x6b4a38), 0.2));
  }
  return h;
}

H wearHead(vec3 q, H h) {
  if (uWear == 1) { // school cap
    vec3 c = q - vec3(0.0, 0.20, -0.02);
    float dome = smax(sdEll(c, vec3(0.600, 0.450, 0.560)), -c.y - 0.02 + 0.10, 0.03);
    vec3 col = hex(0x1f6fd6);
    col = mix(col, hex(0x1a5bb0), smoothstep(0.016, 0.008, min(abs(c.x), abs(abs(c.x) - 0.30 * sqrt(max(0.0, 1.0 - c.y * c.y * 4.0))))));
    H cap = M(dome, col, 0.15);
    vec3 b = c - vec3(0.0, 0.085, 0.50);
    b.yz = rot(0.22) * b.yz;
    float brim = smax(sdEll(b, vec3(0.44, 0.30, 0.36)), abs(b.y) - 0.022, 0.02);
    brim = smax(brim, -(b.z + 0.10), 0.03);
    cap = U(cap, M(brim, hex(0x174f9c), 0.15));
    cap = U(cap, M(sdEll(c - vec3(0.0, 0.452, 0.0), vec3(0.055, 0.032, 0.055)), hex(0x174f9c), 0.15));
    h = U(h, cap);
  } else if (uWear == 2) { // round glasses
    vec3 a = vec3(abs(q.x), q.yz) - vec3(0.262, 0.055, 0.535);
    a.xz = rot(-0.32) * a.xz;
    float ring = length(vec2(length(a.xy) - 0.158, a.z)) - 0.020;
    h = U(h, M(ring, hex(0x12302b), 0.75));
    vec3 s = vec3(abs(q.x), q.yz);
    h = U(h, M(sdCap(s, vec3(0.0, 0.085, 0.595), vec3(0.105, 0.075, 0.580), 0.018, 0.018), hex(0x12302b), 0.75));
    h = U(h, M(sdCap(s, vec3(0.415, 0.075, 0.485), vec3(0.625, 0.13, 0.05), 0.017, 0.017), hex(0x12302b), 0.75));
  } else if (uWear == 4) { // hibiscus
    vec3 f = q - vec3(0.385, 0.375, 0.225);
    f.xz = rot(-0.62) * f.xz; f.yz = rot(0.55) * f.yz;
    float an = atan(f.y, f.x), k = 2.0 * PI / 5.0; float id = floor(an / k + 0.5);
    vec2 pr = rot(id * k) * f.xy;
    float petal = sdEll(vec3(pr.x - 0.125, pr.y, f.z - 0.035 - pr.x * 0.12), vec3(0.128, 0.098, 0.028));
    vec3 pc = mix(hex(0xd81f4f), hex(0xff5d86), smoothstep(0.03, 0.20, length(f.xy)));
    h = U(h, M(petal * 0.8, pc, 0.18));
    h = U(h, M(sdCap(f, vec3(0.0, 0.0, 0.03), vec3(0.05, 0.05, 0.21), 0.020, 0.016), hex(0xffc629), 0.2));
    h = U(h, M(sdSphere(f - vec3(0.055, 0.055, 0.215), 0.034), hex(0xffdd55), 0.2));
  } else if (uWear == 5) { // crown
    vec3 c = q - vec3(0.0, 0.535, -0.02); c.yz = rot(-0.12) * c.yz;
    float r = length(c.xz), an = atan(c.z, c.x) + PI / 2.0;
    float spikes = 0.055 + 0.115 * pow(abs(cos(an * 2.5)), 1.3);
    float shell = abs(r - 0.300 - c.y * 0.16) - 0.020;
    float d = smax(shell, max(c.y - spikes, -c.y - 0.095), 0.016) * 0.7;
    h = U(h, M(d, hex(0xffbe1a), 0.62));
    float k = 2.0 * PI / 5.0; float id = floor(an / k + 0.5) * k;
    vec3 tip = vec3(sin(id), 0.0, -cos(id));
    h = U(h, M(sdSphere(c - vec3(tip.x * 0.332, 0.190, tip.z * 0.332), 0.036), hex(0xffd34d), 0.62));
    float id2 = (floor(an / k) + 0.5) * k; vec3 g = vec3(sin(id2), 0.0, -cos(id2));
    h = U(h, M(sdEll(c - vec3(g.x * 0.315, -0.020, g.z * 0.315), vec3(0.040)), hex(0xe0405e), 0.85));
  }
  return h;
}

H prop(vec3 p, H h) {
  if (uProp == 1) { // big yellow pencil
    vec3 q = p - uHandR - vec3(0.02, 0.10, 0.11); q.xy = rot(-0.42) * q.xy;
    float hx = max(abs(q.x) * 0.866 + abs(q.z) * 0.5, abs(q.z));
    float body = max(hx - 0.058, abs(q.y - 0.02) - 0.34);
    h = U(h, M(body - 0.006, hex(0xffc629), 0.35));
    float tip = sdCone(q - vec3(0.0, 0.445, 0.0), 0.085, 0.060, 0.012);
    h = U(h, M(tip, q.y > 0.482 ? hex(0x24303a) : hex(0xf6d9ab), 0.15));
    h = U(h, M(sdCyl(q - vec3(0.0, -0.345, 0.0), 0.035, 0.064, 0.008), hex(0xc9d3d6), 0.6));
    h = U(h, M(sdCyl(q - vec3(0.0, -0.415, 0.0), 0.045, 0.058, 0.022), hex(0xff7f86), 0.15));
  } else if (uProp == 2) { // marked paper + red pen
    vec3 q = p - uHandL - vec3(0.19, 0.06, 0.12); q.xz = rot(-0.22) * q.xz; q.xy = rot(0.12) * q.xy;
    float sheet = sdBox(q - vec3(0.0, 0.0, 0.03 * sin(q.x * 5.0)), vec3(0.27, 0.33, 0.010), 0.008);
    vec3 pc = hex(0xfffefa);
    float ln = 1.0;
    for (int i = 0; i < 4; i++) { float y = 0.10 - float(i) * 0.105; ln = min(ln, length(vec2(max(abs(q.x + 0.05) - (i == 3 ? 0.07 : 0.13), 0.0), q.y - y))); }
    pc = mix(pc, hex(0x9fb4b2), smoothstep(0.015, 0.009, ln));
    vec2 t = q.xy - vec2(0.150, 0.225);
    float tick = min(length(t - vec2(-0.055, -0.010) - vec2(0.045, -0.045) * clamp(dot(t - vec2(-0.055, -0.010), vec2(0.045, -0.045)) / 0.00405, 0.0, 1.0)),
                     length(t - vec2(-0.010, -0.055) - vec2(0.085, 0.105) * clamp(dot(t - vec2(-0.010, -0.055), vec2(0.085, 0.105)) / 0.01825, 0.0, 1.0)));
    pc = mix(pc, hex(0xe0405e), smoothstep(0.018, 0.012, tick));
    h = U(h, M(sheet * 0.8, pc, 0.1));
    vec3 r = p - uHandR - vec3(-0.02, 0.06, 0.11); r.xy = rot(0.62) * r.xy;
    h = U(h, M(sdCap(r, vec3(0.0, -0.16, 0.0), vec3(0.0, 0.24, 0.0), 0.034, 0.034), hex(0xe0405e), 0.55));
    h = U(h, M(sdCone(r - vec3(0.0, 0.30, 0.0), 0.05, 0.032, 0.008), hex(0x24303a), 0.5));
  } else if (uProp == 3) { // trophy held overhead
    vec3 q = p - (uHandL + uHandR) * 0.5 - vec3(0.0, 0.20, 0.02);
    float r = length(q.xz);
    float cup = smax(abs(length(vec3(q.x, (q.y - 0.14) * 0.86, q.z)) - 0.225) - 0.020, q.y - 0.145, 0.018);
    cup = min(cup, sdTorus(q - vec3(0.0, 0.145, 0.0), 0.226, 0.026));
    vec3 a = vec3(abs(q.x) - 0.255, q.y - 0.045, q.z);
    cup = min(cup, length(vec2(length(a.xy) - 0.080, a.z)) - 0.022);
    cup = smin(cup, sdCyl(q - vec3(0.0, -0.145, 0.0), 0.065, 0.035, 0.01), 0.03);
    cup = min(cup, sdCyl(q - vec3(0.0, -0.215, 0.0), 0.026, 0.120, 0.014));
    vec3 tc = hex(0xffbe1a);
    vec2 s = q.xy - vec2(0.0, 0.035); float an = atan(s.x, s.y); float star = length(s) - 0.085 * (0.70 + 0.30 * cos(an * 5.0));
    if (q.z > 0.0) tc = mix(tc, hex(0xffe79a), smoothstep(0.008, -0.004, star));
    h = U(h, M(cup, tc, 0.62));
    h = U(h, M(sdBox(q - vec3(0.0, -0.285, 0.0), vec3(0.135, 0.050, 0.110), 0.018), hex(0x1d4a45), 0.35));
  } else if (uProp == 4) { // scallop shell on the tummy
    vec3 q = p - (uHandL + uHandR) * 0.5 - vec3(0.0, 0.03, 0.12);
    float an = atan(q.x, q.y + 0.13), r = length(q.xy + vec2(0.0, 0.13));
    float ribs = 0.012 * cos(an * 17.0);
    float d = smax(sdEll(q - vec3(0.0, 0.0, 0.0), vec3(0.205 + ribs, 0.185 + ribs, 0.075 + ribs * 0.9)), abs(an) - 1.35, 0.02);
    vec3 sc = mix(hex(0xff8fae), hex(0xffd3da), smoothstep(-0.3, 1.0, cos(an * 17.0)) * 0.55 + smoothstep(0.32, 0.05, r) * 0.3);
    h = U(h, M(d * 0.75, sc, 0.4));
  }
  return h;
}

H otter(vec3 p) {
  // Squash and stretch about the feet, then lean.
  p.y -= uBody.y; p.y /= uBody.z; p.xz *= sqrt(uBody.z);
  vec3 b = p; b.x += uBody.x * 0.35 * b.y * b.y * 0.5;
  // Body: a long, soft pear.
  float d = sdEll(b - vec3(0.0, 0.50, -0.02), vec3(0.455, 0.475, 0.405));
  d = smin(d, sdEll(b - vec3(0.0, 0.88, 0.0), vec3(0.345, 0.420, 0.310)), 0.16);
  float belly = smin(sdEll(b - vec3(0.0, 0.54, 0.36), vec3(0.310, 0.430, 0.320)), sdEll(b - vec3(0.0, 1.02, 0.30), vec3(0.235, 0.330, 0.260)), 0.10);
  vec3 bc = mix(hex(FUR), hex(CREAM), smoothstep(0.03, -0.03, belly));
  H h = M(d, bc, 0.12);
  // Tail: thick at the root, tapering, resting on the floor.
  vec2 t = sdBezier(b, vec3(0.05, 0.22, -0.26), vec3(0.62, -0.02, -0.52), uTail);
  float tr = mix(0.235, 0.070, pow(t.y, 0.80));
  h = sU(h, M(t.x - tr, mix(hex(FUR), hex(FUR_D), smoothstep(0.35, 1.0, t.y)), 0.12), 0.10);
  // Feet with toes
  vec3 a = vec3(abs(b.x), b.yz);
  vec3 f = a - vec3(0.245, 0.080, 0.220); f.xz = rot(-0.30) * f.xz;
  float foot = smax(sdEll(f, vec3(0.165, 0.098, 0.225)), -f.y - 0.078, 0.02);
  for (int i = -1; i <= 1; i++) foot = smin(foot, sdSphere(f - vec3(float(i) * 0.088, -0.018, 0.185 - abs(float(i)) * 0.028), 0.062), 0.045);
  h = sU(h, M(foot, hex(FUR_D), 0.18), 0.03);
  // Arms
  h = sU(h, limb(b, vec3(-0.300, 0.985, 0.045), uElbowL, uHandL), 0.055);
  h = sU(h, limb(b, vec3(0.300, 0.985, 0.045), uElbowR, uHandR), 0.055);
  h = U(h, hand(b, uElbowL, uHandL));
  h = U(h, hand(b, uElbowR, uHandR));
  if (uWear == 3) { // striped scarf
    vec3 s = b - vec3(0.0, 1.035, 0.03); s.yz = rot(0.12) * s.yz;
    float an = atan(s.x, s.z);
    float sc = length(vec2(length(s.xz * vec2(1.0, 1.04)) - 0.375, s.y)) - 0.112 + 0.006 * sin(an * 60.0);
    vec3 c1 = mix(hex(0xe0405e), hex(0xfff3dc), smoothstep(-0.1, 0.1, sin(an * 9.0)));
    h = U(h, M(sc * 0.85, c1, 0.05));
    vec3 e = b - vec3(0.200, 0.78, 0.440); e.xy = rot(-0.16) * e.xy; e.yz = rot(-0.16) * e.yz;
    vec3 c2 = mix(hex(0xe0405e), hex(0xfff3dc), smoothstep(-0.1, 0.1, sin(e.y * 42.0)));
    h = U(h, M(sdBox(e, vec3(0.088, 0.205, 0.036), 0.032), c2, 0.05));
  }
  h = prop(b, h);
  // Head
  vec3 q = b - vec3(0.0, 1.475, 0.035);
  if (length(q) < 1.5) {
    q.xy = rot(uHead.z) * q.xy; q.xz = rot(uHead.y) * q.xz; q.yz = rot(uHead.x) * q.yz;
    H hd = wearHead(q, face(q));
    h = sU(h, hd, 0.045);
  } else h.d = min(h.d, length(q) - 1.2);
  h.d *= uBody.z < 1.0 ? uBody.z : 1.0;
  return h;
}

H map(vec3 p) {
  vec3 q = p;
  if (dot(uTurn, uTurn) > 0.0) { q.y -= 0.9; q.xy = rot(uTurn.z) * q.xy; q.xz = rot(uTurn.y) * q.xz; q.yz = rot(uTurn.x) * q.yz; q.y += 0.9; }
  H h = otter(q);
  if (uWater > 0.0) {
    h.d = smax(h.d, uWater - p.y, 0.012);
    float r = length(p.xz * vec2(1.0, 1.08));
    float wob = 0.035 * sin(atan(p.z, p.x) * 5.0 + 1.0) + 0.02 * sin(atan(p.z, p.x) * 9.0);
    float ring = sdTorus(vec3(p.x, (p.y - uWater) * 2.2, p.z * 1.08), 0.62 + wob, 0.050);
    ring = min(ring, sdTorus(vec3(p.x, (p.y - uWater) * 3.0, p.z * 1.08), 0.90 + wob * 1.4, 0.028));
    h = U(h, M(ring * 0.45, hex(0xf4fffd), 0.2));
  }
  return h;
}
