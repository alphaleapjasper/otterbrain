#define STEP 0.80
#define TMAX 24.0
#define SUN_SIZE 0.16
#define WRAP 0.16
uniform vec3 uTint, uTint2;
uniform float uSpin;

float ngon(vec2 p, float r, int n) { float a = PI / float(n), b = atan(p.x, p.y) + a; return cos(floor(b / (2.0 * a)) * 2.0 * a - b + a) * length(p) - r; }
float extrude(float d2, float z, float h, float r) { vec2 w = vec2(d2 + r, abs(z) - h + r); return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - r; }
float seg2(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
float poly6(vec2 p, vec2 v[6]) { float d = dot(p - v[0], p - v[0]), s = 1.0; for (int i = 0, j = 5; i < 6; j = i, i++) { vec2 e = v[j] - v[i], w = p - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(b, b)); bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; } return s * sqrt(d); }
float star2(vec2 p, float r) { const vec2 k1 = vec2(0.809016994, -0.587785252), k2 = vec2(-0.809016994, -0.587785252); p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r; vec2 ba = 0.48 * vec2(-k1.y, k1.x) - vec2(0.0, 1.0); float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r); return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y); }
float decal(vec2 p, float slot) { vec2 u = p + 0.5; if (any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) return 0.0; return texture(uDecal, vec2((u.x + slot) * 0.25, u.y)).r; }

H flame(vec3 p) {
  vec2 a = sdBezier(p, vec3(0.0, -0.40, 0.0), vec3(-0.22, 0.30, 0.0), vec3(0.14, 0.98, 0.0));
  float d = a.x - mix(0.56, 0.02, pow(a.y, 0.80)); vec2 b = sdBezier(p, vec3(0.22, -0.40, 0.02), vec3(0.62, -0.02, 0.0), vec3(0.50, 0.46, 0.0)); d = smin(d, b.x - mix(0.36, 0.02, b.y), 0.10);
  vec2 l = sdBezier(p, vec3(-0.20, -0.40, 0.02), vec3(-0.60, -0.10, 0.0), vec3(-0.50, 0.26, 0.0)); d = smin(d, l.x - mix(0.36, 0.02, l.y), 0.10);
  H h = H(d * 0.9, mix(hex(0xff6a1f), hex(0xff9a2e), smoothstep(-0.6, 0.9, p.y)), 0.45, 0.22);
  vec2 i = sdBezier(p, vec3(0.0, -0.46, 0.34), vec3(-0.10, -0.05, 0.40), vec3(0.06, 0.32, 0.22)); return U(h, H((i.x - mix(0.34, 0.02, i.y)) * 0.9, hex(0xffd23c), 0.45, 0.35));
}
H shell(vec3 p) {
  p.y += 0.06; float an = atan(p.x, p.y + 0.72), r = length(p.xy + vec2(0.0, 0.72)); float k = cos(an * 15.0);
  float edge = 1.42 + 0.045 * k - 0.10 * pow(abs(an) / 0.95, 4.0); float th = 0.34 * sqrt(max(0.0, 1.0 - pow(r / 1.50, 2.6))) + 0.03 + 0.030 * k * smoothstep(0.1, 0.8, r);
  float d = smax(smax(r - edge, abs(an) - 0.95, 0.04), abs(p.z) - th, 0.05); vec3 c = mix(hex(0xff6f98), hex(0xffc4d2), 0.5 + 0.5 * k); c = mix(c, hex(0xffe6ea), 0.55 * smoothstep(0.035, 0.0, abs(fract(r * 2.6) - 0.5) - 0.14));
  H h = M(d * 0.62, c, 0.42); return U(h, M(sdBox(p - vec3(0.0, -0.74, 0.0), vec3(0.30, 0.11, 0.13), 0.06), hex(0xff86a8), 0.42));
}
H bolt(vec3 p) { vec2 v[6] = vec2[6](vec2(0.16, 0.98), vec2(-0.58, -0.12), vec2(-0.06, -0.12), vec2(-0.18, -0.98), vec2(0.58, 0.20), vec2(0.06, 0.20)); return M(extrude(poly6(p.xy, v) - 0.02, p.z, 0.21, 0.10) * 0.9, mix(hex(0xffb31a), hex(0xffd84a), smoothstep(-0.9, 0.8, p.y)), 0.55); }
H star(vec3 p) { float d2 = star2(p.xy + vec2(0.0, 0.05), 0.98) - 0.06; float puff = 0.24 + 0.14 * smoothstep(0.0, -0.5, d2); return M(extrude(d2, p.z, puff, 0.14) * 0.75, mix(uTint, uTint2, smoothstep(-0.8, 0.9, p.y)), 0.5); }
H heart(vec3 p) { vec2 q = vec2(abs(p.x), p.y + 0.12); q *= 0.92; float d2 = q.y + q.x > 0.92 ? length(q - vec2(0.36, 0.56)) - 0.3394 * 1.17 : sqrt(min(dot(q - vec2(0.0, 0.92), q - vec2(0.0, 0.92)), dot(q - 0.5 * max(q.x + q.y, 0.0), q - 0.5 * max(q.x + q.y, 0.0)))) * sign(q.x - q.y); q = vec2(abs(p.x), p.y); float a = sdEll(vec3(q.x - 0.40, q.y - 0.24, p.z), vec3(0.50, 0.50, 0.36)); float b = sdCap(vec3(q, p.z), vec3(0.40, 0.16, 0.0), vec3(0.0, -0.76, 0.0), 0.44, 0.10); return M(smin(a, b, 0.12) * 0.9, hex(0xf2456a), 0.55); }
H freeze(vec3 p) {
  H h = M(sdBox(p, vec3(0.74), 0.20), mix(hex(0x74c6f5), hex(0xc9efff), smoothstep(-0.8, 0.9, p.y + p.x * 0.3)), 0.88);
  vec3 a = abs(p); vec2 f = a.z > a.x && a.z > a.y ? p.xy : (a.x > a.y ? p.zy : p.xz); float k = PI / 3.0; float an = atan(f.y, f.x); vec2 g = rot(floor(an / k + 0.5) * k) * f; g.y = abs(g.y);
  float l = min(seg2(g, vec2(0.0), vec2(0.46, 0.0)), min(seg2(g, vec2(0.26, 0.0), vec2(0.38, 0.12)), seg2(g, vec2(0.13, 0.0), vec2(0.22, 0.09)))); h.c = mix(h.c, vec3(1.0), smoothstep(0.050, 0.036, l)); return h;
}
H trophy(vec3 p) {
  vec3 q = p; float cup = smax(abs(length(vec3(q.x, (q.y - 0.42) * 0.80, q.z)) - 0.60) - 0.05, q.y - 0.44, 0.04); cup = min(cup, sdTorus(q - vec3(0.0, 0.44, 0.0), 0.60, 0.075));
  vec3 a = vec3(abs(q.x) - 0.66, q.y - 0.16, q.z); cup = min(cup, length(vec2(length(a.xy * vec2(1.0, 0.86)) - 0.24, a.z)) - 0.062); cup = smin(cup, sdCyl(q - vec3(0.0, -0.44, 0.0), 0.20, 0.10, 0.03), 0.08); cup = min(cup, sdCyl(q - vec3(0.0, -0.60, 0.0), 0.06, 0.30, 0.03));
  vec3 c = hex(0xffbe1a); if (q.z > 0.0) c = mix(c, hex(0xfff0b0), smoothstep(0.01, -0.01, star2(q.xy - vec2(0.0, 0.10), 0.26))); H h = M(cup * 0.85, c, 0.66);
  return U(h, M(sdBox(q - vec3(0.0, -0.82, 0.0), vec3(0.42, 0.17, 0.34), 0.05), hex(0x1d4a45), 0.4));
}
H papers(vec3 p) {
  vec3 b = p - vec3(-0.12, 0.02, -0.16); b.xy = rot(-0.20) * b.xy; H h = M(sdBox(b, vec3(0.60, 0.80, 0.035), 0.03), uTint, 0.15);
  vec3 q = p - vec3(0.06, -0.02, 0.06); q.xy = rot(0.07) * q.xy; q.z += 0.05 * q.x * q.x; float d = sdBox(q, vec3(0.62, 0.82, 0.035), 0.03); vec3 c = hex(0xfffefa);
  if (q.z > 0.0) { float l = 1.0; for (int i = 0; i < 4; i++) l = min(l, seg2(q.xy, vec2(-0.40, 0.12 - float(i) * 0.20), vec2(i == 3 ? 0.02 : 0.36, 0.12 - float(i) * 0.20))); c = mix(c, hex(0xa9c4c0), smoothstep(0.036, 0.026, l)); c = mix(c, hex(0x24433f), smoothstep(0.052, 0.040, seg2(q.xy, vec2(-0.40, 0.50), vec2(-0.05, 0.50)))); c = mix(c, hex(0xe0405e), smoothstep(0.052, 0.040, min(seg2(q.xy, vec2(0.18, 0.46), vec2(0.28, 0.34)), seg2(q.xy, vec2(0.28, 0.34), vec2(0.48, 0.64))))); }
  return U(h, M(d * 0.9, c, 0.12));
}
H chat(vec3 p) {
  float d = sdBox(p - vec3(0.0, 0.12, 0.0), vec3(0.88, 0.66, 0.26), 0.24); d = smin(d, sdCap(p, vec3(-0.36, -0.40, 0.0), vec3(-0.62, -0.88, 0.0), 0.20, 0.05), 0.10); H h = M(d, mix(hex(0x12876b), hex(0x2cc093), smoothstep(-0.7, 0.8, p.y)), 0.5);
  float o = min(min(sdSphere(p - vec3(-0.40, 0.12, 0.24), 0.125), sdSphere(p - vec3(0.0, 0.12, 0.24), 0.125)), sdSphere(p - vec3(0.40, 0.12, 0.24), 0.125)); return U(h, M(o, vec3(0.98), 0.4));
}
H chart(vec3 p) {
  H h = M(sdBox(p - vec3(0.0, -0.80, 0.0), vec3(0.92, 0.07, 0.34), 0.05), hex(0x1d4a45), 0.35); h = U(h, M(sdBox(p - vec3(-0.56, -0.44, 0.0), vec3(0.22, 0.32, 0.22), 0.07), hex(0xffc629), 0.45));
  h = U(h, M(sdBox(p - vec3(0.0, -0.20, 0.0), vec3(0.22, 0.56, 0.22), 0.07), hex(0xf2684a), 0.45)); return U(h, M(sdBox(p - vec3(0.56, 0.08, 0.0), vec3(0.22, 0.84, 0.22), 0.07), hex(0x2f7de1), 0.45));
}
H mapi(vec3 p) {
  vec3 q = p - vec3(0.0, -0.34, 0.0); float d = sdBox(q, vec3(0.90, 0.20, 0.74), 0.14); vec3 c = hex(0x7cc25f); float r = abs(q.x + 0.05 - 0.26 * sin(q.z * 3.2)); c = mix(c, vec3(1.0), smoothstep(0.30, 0.28, r)); c = mix(c, hex(0x2ba6b6), smoothstep(0.24, 0.22, r)); if (q.y < 0.10) c = hex(0xb98a5a); H h = M(d, c, 0.25);
  vec3 t = p - vec3(-0.62, -0.02, 0.22); h = U(h, M(sdEll(t, vec3(0.20, 0.21, 0.20)), hex(0x2f8f4e), 0.05));
  vec3 n = p - vec3(0.34, 0.46, 0.02); float pin = smin(sdSphere(n, 0.34), sdCone(n - vec3(0.0, -0.38, 0.0), 0.28, 0.03, 0.26), 0.05); h = U(h, M(pin, hex(0xf2456a), 0.6)); return U(h, M(sdSphere(n - vec3(0.0, 0.03, 0.24), 0.155), vec3(0.98), 0.3));
}
H abacus(vec3 p) {
  float f = max(sdBox(p, vec3(0.92, 0.74, 0.13), 0.08), -sdBox(p, vec3(0.74, 0.56, 0.3), 0.04)); H h = M(f, hex(0xb9713c), 0.3);
  for (int i = 0; i < 3; i++) { float y = 0.34 - float(i) * 0.34; h = U(h, M(length(p.yz - vec2(y, 0.0)) - 0.022 + max(0.0, abs(p.x) - 0.76), hex(0xe7ded0), 0.6)); int n = 5; for (int k = 0; k < n; k++) { float gap = k < (i == 1 ? 2 : (i == 0 ? 3 : 4)) ? 0.0 : 0.36; float x = -0.62 + float(k) * 0.215 + gap; vec3 cc = i == 0 ? hex(0xf2684a) : (i == 1 ? hex(0xffc629) : hex(0x2f7de1)); h = U(h, M(sdEll(p - vec3(x, y, 0.0), vec3(0.098, 0.150, 0.150)), cc, 0.55)); } } return h;
}
H flask(vec3 p) {
  float r = length(p.xz); float body = smin(sdCone(p - vec3(0.0, -0.30, 0.0), 0.50, 0.66, 0.20), sdCyl(p - vec3(0.0, 0.42, 0.0), 0.36, 0.20, 0.03), 0.08) - 0.05; vec3 c = p.y < -0.12 + 0.03 * sin(p.x * 7.0) ? mix(hex(0x178a58), hex(0x3fd58c), smoothstep(-0.8, -0.1, p.y)) : hex(0xe4f6f4); float b = min(length(p.xy - vec2(-0.20, -0.48)) - 0.085, min(length(p.xy - vec2(0.14, -0.34)) - 0.060, length(p.xy - vec2(0.24, -0.62)) - 0.050)); if (p.z > 0.0) c = mix(c, hex(0xc9ffe4), smoothstep(0.01, -0.01, b));
  H h = M(body, c, 0.85); h = U(h, M(sdTorus(p - vec3(0.0, 0.78, 0.0), 0.225, 0.060), hex(0xf4fffd), 0.7)); return U(h, M(min(sdSphere(p - vec3(0.10, 1.00, 0.0), 0.085), sdSphere(p - vec3(-0.08, 0.90, 0.05), 0.055)), hex(0x3fd58c), 0.7));
}
H book(vec3 p) {
  vec3 q = p; float cov = max(sdBox(q, vec3(0.66, 0.86, 0.24), 0.07), -sdBox(q - vec3(0.10, 0.0, 0.0), vec3(0.66, 0.79, 0.165), 0.02)); vec3 c = mix(hex(0x1f5fc0), hex(0x3f8ff0), smoothstep(-0.9, 0.9, p.y)); if (q.z > 0.2) c = mix(c, vec3(1.0), decal((q.xy - vec2(0.04, 0.02)) / 1.05, 0.0)); if (q.x < -0.50) c *= 0.82; H h = M(cov * 0.9, c, 0.35);
  h = U(h, M(sdBox(q - vec3(0.02, 0.0, 0.0), vec3(0.58, 0.78, 0.155), 0.02), hex(0xfff6e4) * (0.92 + 0.08 * step(0.5, fract(q.z * 26.0))), 0.05)); return U(h, M(sdBox(q - vec3(0.30, -0.80, 0.02), vec3(0.075, 0.20, 0.02), 0.01), hex(0xffc629), 0.2));
}
H bulb(vec3 p) { float g = smin(sdSphere(p - vec3(0.0, 0.28, 0.0), 0.60), sdCone(p - vec3(0.0, -0.32, 0.0), 0.18, 0.28, 0.40), 0.14); H h = H(g, mix(hex(0xffc021), hex(0xffe37a), smoothstep(-0.4, 0.8, p.y)), 0.75, 0.30); float s = sdCyl(p - vec3(0.0, -0.68, 0.0), 0.17, 0.27 + 0.022 * sin(p.y * 42.0), 0.03); h = U(h, M(s * 0.8, hex(0xb9c6ca), 0.65)); return U(h, M(sdCyl(p - vec3(0.0, -0.90, 0.0), 0.05, 0.14, 0.04), hex(0x24433f), 0.4)); }
H camera(vec3 p) { H h = M(min(sdBox(p, vec3(0.90, 0.58, 0.28), 0.15), sdBox(p - vec3(-0.10, 0.60, 0.0), vec3(0.32, 0.16, 0.20), 0.07)), hex(0x2f7de1), 0.45); vec3 q = p - vec3(0.0, -0.02, 0.28); h = U(h, M(sdCyl(q.xzy, 0.13, 0.42, 0.04), hex(0xf4f7f6), 0.4)); h = U(h, M(sdCyl(q.xzy - vec3(0.0, 0.10, 0.0), 0.08, 0.31, 0.03), hex(0x173a47), 0.95)); h = U(h, M(sdCyl((p - vec3(0.62, 0.34, 0.27)).xzy, 0.04, 0.09, 0.02), hex(0xffc629), 0.6)); return U(h, M(sdCyl(p - vec3(-0.62, 0.60, 0.0), 0.06, 0.13, 0.03), hex(0xe0405e), 0.4)); }
H pencil(vec3 p) { vec3 q = p; q.xy = rot(-0.72) * q.xy; float hx = max(abs(q.x) * 0.866 + abs(q.z) * 0.5, abs(q.z)); float b = max(hx - 0.20, abs(q.y - 0.02) - 0.62) - 0.015; H h = M(b, abs(q.x) < 0.10 ? hex(0xffd23c) : hex(0xffb920), 0.4); h = U(h, M(sdCone(q - vec3(0.0, 0.84, 0.0), 0.20, 0.215, 0.03), q.y > 0.93 ? hex(0x24303a) : hex(0xf6d9ab), 0.15)); h = U(h, M(sdCyl(q - vec3(0.0, -0.68, 0.0), 0.08, 0.232, 0.02), hex(0xc9d3d6), 0.65)); return U(h, M(sdCyl(q - vec3(0.0, -0.86, 0.0), 0.12, 0.205, 0.07), hex(0xff7f98), 0.15)); }
H target(vec3 p) { vec3 q = p; q.xz = rot(0.35) * q.xz; float r = length(q.xy); vec3 c = mod(floor(r / 0.185), 2.0) < 0.5 ? hex(0xe0405e) : hex(0xfffaf0); H h = M(sdCyl(q.xzy, 0.11, 0.88, 0.05), c, 0.35); vec3 a = q - vec3(0.0, 0.0, 0.10); h = U(h, M(sdCap(a, vec3(0.0), vec3(0.52, 0.44, 0.62), 0.034, 0.034), hex(0xffc629), 0.4)); return U(h, M(sdBox(vec3(rot(-0.70) * (a.xy - vec2(0.50, 0.42)), a.z - 0.58), vec3(0.17, 0.10, 0.12), 0.03), hex(0x2f7de1), 0.4)); }
H timer(vec3 p) { vec3 q = p + vec3(0.0, 0.10, 0.0); float r = length(q.xy); H h = M(sdCyl(q.xzy, 0.20, 0.80, 0.10), hex(0xf2684a), 0.45); h = U(h, M(sdCyl(q.xzy - vec3(0.0, 0.13, 0.0), 0.10, 0.63, 0.03), hex(0xfffefa), 0.3)); float an = atan(q.y, q.x), k = PI / 6.0; vec2 t = rot(floor(an / k + 0.5) * k) * q.xy; if (q.z > 0.2 && r < 0.62) h.c = mix(h.c, hex(0x24433f), smoothstep(0.024, 0.016, seg2(t, vec2(0.50, 0.0), vec2(0.55, 0.0)))); h = U(h, M(min(sdCap(q, vec3(0.0, 0.0, 0.25), vec3(0.0, 0.42, 0.25), 0.036, 0.030), sdCap(q, vec3(0.0, 0.0, 0.25), vec3(0.26, -0.12, 0.25), 0.040, 0.034)), hex(0x24433f), 0.3)); h = U(h, M(sdCyl(p - vec3(0.0, 0.84, 0.0), 0.12, 0.13, 0.04), hex(0xc9d3d6), 0.6)); vec3 b = p - vec3(0.56, 0.60, 0.0); b.xy = rot(-0.75) * b.xy; return U(h, M(sdCyl(b, 0.09, 0.09, 0.03), hex(0xc9d3d6), 0.6)); }
H fish(vec3 p) {
  p.xz = rot(-0.30) * p.xz; p.x += 0.10; p.z -= 0.10 * sin(p.x * 2.2 + 1.0);
  float d = sdEll(p - vec3(0.10, 0.0, 0.0), vec3(0.72, 0.46, 0.27)); vec3 tq = p - vec3(-0.80, 0.0, 0.0); float tail = max(sdEll(vec3(tq.x + 0.06, abs(tq.y) - 0.24, tq.z), vec3(0.26, 0.27, 0.075)), -tq.x - 0.36); d = smin(d, tail, 0.10);
  d = smin(d, sdEll(p - vec3(0.02, 0.44, 0.0), vec3(0.30, 0.17, 0.055)), 0.06); vec3 c = mix(uTint, uTint2, smoothstep(0.15, -0.30, p.y)); float st = smoothstep(0.09, 0.07, abs(p.x - 0.28 + p.y * p.y * 0.5)) + smoothstep(0.08, 0.06, abs(p.x + 0.14 + p.y * p.y * 0.5)); if (p.x > -0.6) c = mix(c, vec3(1.0), 0.88 * min(st, 1.0)); H h = M(d * 0.85, c, 0.5);
  vec3 e = vec3(p.x - 0.55, p.y - 0.10, abs(p.z) - 0.19); h = U(h, M(sdEll(e, vec3(0.115, 0.125, 0.07)), vec3(0.98), 0.6)); h = U(h, M(sdEll(e - vec3(0.022, 0.0, 0.040), vec3(0.070, 0.080, 0.05)), hex(0x1b1513), 0.93)); H w = M(sdSphere(e - vec3(0.0, 0.034, 0.088), 0.022), vec3(1.0), 0.0); w.e = 0.6; h = U(h, w);
  vec3 fn = vec3(p.x - 0.06, p.y + 0.12, abs(p.z) - 0.30); fn.xy = rot(0.5) * fn.xy; h = U(h, M(sdEll(fn, vec3(0.22, 0.10, 0.045)), uTint, 0.4)); if (p.z > 0.0) h.c = mix(h.c, hex(0x7a3020), smoothstep(0.022, 0.014, seg2(p.xy, vec2(0.70, -0.13), vec2(0.78, -0.09)))); return h;
}
H paw(vec3 p) { vec3 c = hex(0x573220); float d = sdEll(p - vec3(0.0, -0.32, 0.0), vec3(0.50, 0.42, 0.20)); for (int i = 0; i < 4; i++) { float a = (float(i) - 1.5) * 0.46; d = min(d, sdEll(p - vec3(sin(a) * 0.86, cos(a) * 0.80 - 0.22, 0.0), vec3(0.185, 0.225, 0.16))); } return M(d, c, 0.35); }
H rocket(vec3 p) { p.xy = rot(-0.55) * p.xy; float r = length(p.xz); float d = sdEll(p - vec3(0.0, 0.10, 0.0), vec3(0.36, 0.88, 0.36)); d = smax(d, -p.y - 0.52, 0.04); vec3 c = p.y > 0.52 ? hex(0xe0405e) : hex(0xfffaf0); H h = M(d, c, 0.5); float k = 2.0 * PI / 3.0; float id = floor((atan(p.z, p.x) - 0.5) / k + 0.5) * k + 0.5; vec3 f = p; f.xz = rot(id) * f.xz; h = U(h, M(max(sdEll(f - vec3(0.32, -0.46, 0.0), vec3(0.26, 0.34, 0.06)), -f.y - 0.78), hex(0xe0405e), 0.5)); h = U(h, M(sdTorus((p - vec3(0.0, 0.20, 0.34)).xzy, 0.15, 0.045), hex(0x2f7de1), 0.5)); h = U(h, M(sdEll(p - vec3(0.0, 0.20, 0.30), vec3(0.14, 0.14, 0.06)), hex(0x9fe0f5), 0.9)); vec2 b = sdBezier(p, vec3(0.0, -0.52, 0.0), vec3(0.0, -0.80, 0.0), vec3(0.0, -1.10, 0.0)); return U(h, H(b.x - mix(0.20, 0.02, b.y), mix(hex(0xffd23c), hex(0xff7a1f), b.y), 0.3, 0.7)); }
H medal(vec3 p) { vec3 r = vec3(abs(p.x), p.yz); r.xy = rot(-0.42) * r.xy; H h = M(sdBox(r - vec3(0.06, 0.60, -0.06), vec3(0.17, 0.44, 0.03), 0.02), p.x > 0.0 ? hex(0xe0405e) : hex(0x2f7de1), 0.2); vec3 q = p + vec3(0.0, 0.28, 0.0); h = U(h, M(sdCyl(q.xzy, 0.12, 0.62, 0.05), hex(0xffb71a), 0.62)); h = U(h, M(sdTorus((q - vec3(0.0, 0.0, 0.11)).xzy, 0.50, 0.040), hex(0xffd04a), 0.62)); return U(h, M(extrude(star2(q.xy, 0.33) - 0.02, q.z - 0.12, 0.05, 0.03), hex(0xfff0b0), 0.5)); }
H lens(vec3 p) { p.xy = rot(0.0) * p.xy; vec3 q = p - vec3(-0.16, 0.18, 0.0); H h = M(sdTorus(q.xzy, 0.56, 0.095), hex(0x1d4a45), 0.55); h = U(h, M(sdCyl(q.xzy, 0.025, 0.54, 0.02), hex(0xc3ecf5), 0.95)); vec3 d = vec3(0.72, -0.70, 0.0); return U(h, M(sdCap(p, vec3(0.32, -0.30, 0.0), d, 0.10, 0.135), hex(0xffb920), 0.45)); }
H lockp(vec3 p) { H h = M(sdBox(p - vec3(0.0, -0.28, 0.0), vec3(0.62, 0.50, 0.26), 0.14), hex(0xc6d0cd), 0.45); vec3 q = p - vec3(0.0, 0.24, 0.0); float s = length(vec2(length(vec2(q.x, max(q.y, 0.0))) - 0.36, q.z)) - 0.095; s = max(s, -q.y - 0.10); h = U(h, M(s, hex(0x93a5a1), 0.6)); return U(h, M(min(sdCyl((p - vec3(0.0, -0.22, 0.26)).xzy, 0.03, 0.10, 0.02), sdBox(p - vec3(0.0, -0.38, 0.26), vec3(0.045, 0.14, 0.03), 0.02)), hex(0x3f5552), 0.4)); }
H gift(vec3 p) { H h = M(sdBox(p - vec3(0.0, -0.32, 0.0), vec3(0.66, 0.48, 0.60), 0.06), hex(0xf2456a), 0.35); h = U(h, M(sdBox(p - vec3(0.0, 0.20, 0.0), vec3(0.76, 0.14, 0.70), 0.05), hex(0xff6485), 0.35)); h = U(h, M(sdBox(p - vec3(0.0, -0.22, 0.0), vec3(0.13, 0.585, 0.715), 0.03), hex(0xffc629), 0.4)); h = U(h, M(sdBox(p - vec3(0.0, -0.22, 0.0), vec3(0.775, 0.585, 0.13), 0.03), hex(0xffc629), 0.4)); vec3 b = vec3(abs(p.x) - 0.27, p.y - 0.56, p.z); b.xy = rot(-0.45) * b.xy; h = U(h, M(length(vec2(length(b.xy * vec2(0.72, 1.15)) - 0.20, b.z)) - 0.075, hex(0xffd23c), 0.4)); return U(h, M(sdSphere(p - vec3(0.0, 0.42, 0.0), 0.12), hex(0xffc629), 0.4)); }

// Stepping stones, seen from the same tilt as the river tiles.
H stone(vec3 p, float r, bool big) {
  float an = atan(p.z, p.x), R = length(p.xz); float wob = 0.035 * sin(an * 3.0 + 1.0) + 0.025 * sin(an * 5.0);
  float rock = sdCyl(p - vec3(0.0, 0.05, 0.0), 0.22, r + 0.10 + wob - 0.06 * p.y, 0.12); H h = M(rock * 0.8, mix(hex(0x7f8f89), hex(0xb4c0b8), smoothstep(-0.2, 0.3, p.y + 0.1 * vnoise(p * 6.0))), 0.1);
  float top = big ? extrude(ngon(p.xz, r - 0.02, 6), p.y - 0.33, 0.12, 0.09) : sdCyl(p - vec3(0.0, 0.33, 0.0), 0.12, r, 0.09); H t = M(top, uTint, 0.42); float rim = abs((big ? ngon(p.xz, r - 0.02, 6) + r : R) - r + 0.17) ; if (p.y > 0.40) t.c = mix(t.c, uTint2, smoothstep(0.035, 0.022, rim)); h = U(h, t);
  float ring = sdTorus(vec3(p.x, (p.y + 0.12) * 2.0, p.z), r + 0.26 + 0.03 * sin(an * 5.0 + 2.0), 0.040); ring = min(ring, sdTorus(vec3(p.x, (p.y + 0.12) * 3.0, p.z), r + 0.44 + 0.04 * sin(an * 4.0), 0.020)); h = U(h, M(ring * 0.5, hex(0xf4fffd), 0.2));
  if (p.y < -0.14) h.d = max(h.d, -0.14 - p.y); return h;
}
H flagstone(vec3 p) { H h = stone(p, 0.92, true); vec3 q = p - vec3(0.66, 0.40, -0.44); h = U(h, M(sdCyl(q - vec3(0.0, 0.62, 0.0), 0.62, 0.035, 0.01), hex(0xfffaf0), 0.4)); h = U(h, M(sdSphere(q - vec3(0.0, 1.26, 0.0), 0.07), hex(0xffc629), 0.6)); vec3 f = q - vec3(0.36, 0.98, 0.0); f.z += 0.05 * sin(q.x * 8.0); float d = max(sdBox(f, vec3(0.34, 0.21, 0.018), 0.012), -(f.x - 0.34 + 0.8 * (0.21 - abs(f.y)) * -1.0 + 0.0) * -1.0 - 0.0); d = max(sdBox(f, vec3(0.34, 0.21, 0.018), 0.012), (f.x - 0.20) - abs(f.y) * 0.7); return U(h, M(d * 0.7, uTint, 0.2)); }
