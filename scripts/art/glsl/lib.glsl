#version 300 es
// Kaki art: a tiny SDF path tracer. Everything in the app's pictures is modelled in code.
precision highp float;
precision highp int;

uniform vec2 uRes;
uniform int uFrame;
uniform int uBounces;
uniform float uNight;
uniform vec3 uCamPos, uCamTarget;
uniform float uCamFov;    // > 0: perspective, focal length; <= 0: orthographic, -height in world units
uniform vec2 uCamShift;   // picture offset in heights
uniform float uGround;    // 1: soft shadow on the floor, transparent elsewhere
uniform vec3 uSunDir;
uniform sampler2D uPrev;
uniform sampler2D uDecal;
out vec4 fragColor;

const float PI = 3.14159265;

struct H { float d; vec3 c; float g; float e; }; // distance, colour, gloss 0..1, glow

vec3 hex(int h) {
  vec3 s = vec3(float((h >> 16) & 255), float((h >> 8) & 255), float(h & 255)) / 255.0;
  return pow(s, vec3(2.2));
}

// ---- random -------------------------------------------------------------
uint gSeed;
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
// Evenly spread samples (a shifted additive sequence per dimension): far less noise than plain random.
int gDim = 0;
const float STRIDE[16] = float[16](0.41421356, 0.73205081, 0.23606798, 0.64575131, 0.31662479, 0.60555128, 0.12310563, 0.35889894, 0.79583152, 0.38516481, 0.56776436, 0.08276253, 0.40312424, 0.55743852, 0.85565460, 0.28010989);
float rnd() {
  int d = gDim++; uint h = pcg(gSeed + uint(d) * 2654435769u);
  if (d < 16) return fract(float(h) / 4294967295.0 + float(uFrame) * STRIDE[d]);
  return float(pcg(h + uint(uFrame) * 7919u)) / 4294967295.0;
}
float hash1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float n = dot(i, vec3(1.0, 57.0, 113.0));
  #define N(o) fract(sin(n + (o)) * 43758.5453)
  return mix(mix(mix(N(0.0), N(1.0), f.x), mix(N(57.0), N(58.0), f.x), f.y),
             mix(mix(N(113.0), N(114.0), f.x), mix(N(170.0), N(171.0), f.x), f.y), f.z);
}
float fbm(vec3 p) { return vnoise(p) * 0.6 + vnoise(p * 2.1 + 7.0) * 0.28 + vnoise(p * 4.3 + 3.0) * 0.12; }

// ---- shapes -------------------------------------------------------------
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdBox2(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float sdCap(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdCyl(vec3 p, float h, float r, float e) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h) + e; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e; }
float sdCone(vec3 p, float h, float r1, float r2) {
  vec2 q = vec2(length(p.xz), p.y), k1 = vec2(r2, h), k2 = vec2(r2 - r1, 2.0 * h);
  vec2 ca = vec2(q.x - min(q.x, (q.y < 0.0) ? r1 : r2), abs(q.y) - h);
  vec2 cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
float sdTorus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
// Quadratic curve with a varying radius: returns distance along with the position on the curve.
vec2 sdBezier(vec3 pos, vec3 A, vec3 B, vec3 C) {
  vec3 a = B - A, b = A - 2.0 * B + C, c = a * 2.0, d = A - pos;
  float kk = 1.0 / dot(b, b), kx = kk * dot(a, b), ky = kk * (2.0 * dot(a, a) + dot(d, b)) / 3.0, kz = kk * dot(d, a);
  float p = ky - kx * kx, p3 = p * p * p, q = kx * (2.0 * kx * kx - 3.0 * ky) + kz, h = q * q + 4.0 * p3;
  vec2 res;
  if (h >= 0.0) {
    h = sqrt(h); vec2 x = (vec2(h, -h) - q) / 2.0; vec2 uv = sign(x) * pow(abs(x), vec2(1.0 / 3.0));
    float t = clamp(uv.x + uv.y - kx, 0.0, 1.0); vec3 w = d + (c + b * t) * t; res = vec2(dot(w, w), t);
  } else {
    float z = sqrt(-p), v = acos(q / (p * z * 2.0)) / 3.0, m = cos(v), n = sin(v) * 1.732050808;
    vec3 t = clamp(vec3(m + m, -n - m, n - m) * z - kx, 0.0, 1.0);
    vec3 w1 = d + (c + b * t.x) * t.x, w2 = d + (c + b * t.y) * t.y;
    float d1 = dot(w1, w1), d2 = dot(w2, w2); res = d1 < d2 ? vec2(d1, t.x) : vec2(d2, t.y);
  }
  return vec2(sqrt(res.x), res.y);
}

float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
H U(H a, H b) { if (a.d < b.d) return a; return b; }
H sU(H a, H b, float k) {
  float h = clamp(0.5 + 0.5 * (b.d - a.d) / k, 0.0, 1.0);
  return H(mix(b.d, a.d, h) - k * h * (1.0 - h), mix(b.c, a.c, h), mix(b.g, a.g, h), mix(b.e, a.e, h));
}
H M(float d, vec3 c, float g) { return H(d, c, g, 0.0); }
const H FAR = H(1e5, vec3(0.0), 0.0, 0.0);
