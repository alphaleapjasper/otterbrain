
// ---- light --------------------------------------------------------------
vec3 sky(vec3 d) {
  float u = d.y * 0.5 + 0.5;
  vec3 day = mix(vec3(0.62, 0.66, 0.60), vec3(0.98, 0.98, 0.95), smoothstep(0.25, 0.55, u));
  day = mix(day, vec3(0.62, 0.83, 1.05), smoothstep(0.55, 1.0, u));
  // A soft window in front, so eyes and noses catch a friendly highlight.
  float box = smoothstep(0.80, 0.92, dot(d, normalize(vec3(-0.55, 0.75, 0.75))));
  day += vec3(1.8, 1.75, 1.6) * box;
  vec3 night = mix(vec3(0.030, 0.050, 0.080), vec3(0.085, 0.140, 0.230), u) + vec3(0.25, 0.30, 0.42) * box * 0.35;
  return mix(day, night, uNight);
}

bool march(vec3 ro, vec3 rd, float tmin, float tmax, out float t, out H h) {
  t = tmin;
  for (int i = 0; i < 180; i++) {
    h = map(ro + rd * t);
    if (abs(h.d) < 0.0006 * (1.0 + t * 0.12)) return true;
    t += h.d * STEP;
    if (t > tmax) break;
  }
  return false;
}
vec3 normalAt(vec3 p) {
  vec2 e = vec2(1.0, -1.0) * 0.0012;
  return normalize(e.xyy * map(p + e.xyy).d + e.yyx * map(p + e.yyx).d + e.yxy * map(p + e.yxy).d + e.xxx * map(p + e.xxx).d);
}
vec3 cosDir(vec3 n) {
  float a = rnd() * 2.0 * PI, z = rnd() * 2.0 - 1.0; float r = sqrt(max(0.0, 1.0 - z * z));
  return normalize(n + vec3(r * cos(a), r * sin(a), z) * 0.999);
}
vec3 sunSample() {
  vec3 s = normalize(uSunDir), u = normalize(cross(s, vec3(0.0, 1.0, 0.01))), v = cross(u, s);
  float a = rnd() * 2.0 * PI, r = sqrt(rnd()) * SUN_SIZE;
  return normalize(s + (u * cos(a) + v * sin(a)) * r);
}

vec4 shade(vec3 ro, vec3 rd) {
  float t; H h; float tmax = TMAX;
  vec3 sunC = mix(vec3(2.55, 2.30, 1.92), vec3(0.16, 0.26, 0.50), uNight);
  if (!march(ro, rd, 0.0, tmax, t, h)) {
    if (uGround > 0.5 && rd.y < 0.0) {
      vec3 p = ro + rd * (-ro.y / rd.y); float ts; H hs;
      float sun = march(p + vec3(0.0, 0.004, 0.0), sunSample(), 0.004, 8.0, ts, hs) ? 0.0 : 1.0;
      float amb = march(p + vec3(0.0, 0.004, 0.0), cosDir(vec3(0.0, 1.0, 0.0)), 0.004, 3.0, ts, hs) ? 0.0 : 1.0;
      // The shadow melts away well before the picture's edge, so no square ever shows around him.
      float near = 1.0 - smoothstep(0.45, 1.28, length((p.xz - vec2(0.12, -0.10)) * vec2(1.0, 0.85)));
      float a = max(0.0, 1.0 - (sun * 0.55 + amb * 0.45) - 0.05) * 0.68 * near;
      return vec4(hex(0x0d2f33) * 0.5, a);
    }
    return vec4(0.0);
  }
  vec3 col = vec3(0.0), thr = vec3(1.0), pos = ro + rd * t, dir = rd;
  for (int b = 0; b <= uBounces; b++) {
    vec3 n = normalAt(pos);
    vec3 v = -dir;
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    if (h.e > 0.0) col += thr * h.c * h.e;
    // Glossy surfaces sometimes mirror the sky (Fresnel weighted).
    float f = h.g * (0.05 + 0.95 * pow(1.0 - ndv, 5.0)) + max(0.0, h.g - 0.85) * 0.35;
    if (rnd() < f) {
      vec3 r = normalize(reflect(dir, n) + (cosDir(n) - n) * (1.0 - h.g) * 0.55);
      float tr; H hr;
      if (!march(pos + n * 0.004, r, 0.004, tmax * 0.6, tr, hr)) { col += thr * sky(r); break; }
      pos = pos + n * 0.004 + r * tr; dir = r; h = hr; continue;
    }
    vec3 l = sunSample(); float ndl = dot(n, l);
    vec3 alb = h.c;
    if (ndl > -0.18) {
      float ts; H hs;
      float vis = march(pos + n * 0.006, l, 0.004, tmax * 0.6, ts, hs) ? 0.0 : 1.0;
      float wrap = clamp((ndl + WRAP) / (1.0 + WRAP), 0.0, 1.0);
      col += thr * alb * sunC * wrap * mix(vis, 1.0, 0.0);
      vec3 hv = normalize(l + v);
      if (b == 0) col += thr * sunC * vis * h.g * h.g * pow(max(dot(n, hv), 0.0), mix(12.0, 320.0, h.g)) * mix(0.25, 1.6, h.g);
    }
    // Velvet edge: a hint of flocking on matte toys.
    if (b == 0) col += thr * alb * (1.0 - h.g) * pow(1.0 - ndv, 3.0) * 0.40 * mix(1.0, 0.25, uNight);
    thr *= alb;
    if (b == uBounces) { col += thr * sky(n) * 0.55; break; }
    dir = cosDir(n); float tn; H hn;
    if (!march(pos + n * 0.006, dir, 0.004, tmax * 0.6, tn, hn)) { col += thr * sky(dir); break; }
    pos = pos + n * 0.006 + dir * tn; h = hn;
  }
  return vec4(min(col, vec3(mix(6.0, 1.6, uNight))), 1.0);
}

void main() {
  gSeed = pcg(uint(gl_FragCoord.x) + pcg(uint(gl_FragCoord.y) + 17u));
  vec2 jit = vec2(rnd(), rnd());
  // A wider filter than a pixel hides stair-steps on small sprites.
  vec2 px = gl_FragCoord.xy - 0.5 + (jit - 0.5) * 1.35 + 0.5;
  vec2 uv = (px - 0.5 * uRes) / uRes.y + uCamShift;
  vec3 w = normalize(uCamTarget - uCamPos), u = normalize(cross(w, vec3(0.0, 1.0, 0.0))), v = cross(u, w);
  vec3 ro, rd;
  if (uCamFov > 0.0) { ro = uCamPos; rd = normalize(uv.x * u + uv.y * v + uCamFov * w); }
  else { ro = uCamPos + (uv.x * u + uv.y * v) * (-uCamFov); rd = w; }
  vec4 s = shade(ro, rd);
  vec4 cur = vec4(s.rgb * s.a, s.a);
  vec4 prev = texelFetch(uPrev, ivec2(gl_FragCoord.xy), 0);
  fragColor = uFrame == 0 ? cur : prev + cur;
}
