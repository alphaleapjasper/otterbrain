/**
 * Renders SDF scenes on the GPU inside headless Chromium and saves WebP files.
 * One browser page is reused; each job is a compiled scene plus uniforms.
 */
import { chromium } from "@playwright/test";
import { statSync } from "node:fs";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const glsl = (name) => readFile(path.join(HERE, "glsl", `${name}.glsl`), "utf8");

/** With --resume, pictures already newer than the model they come from are left alone. */
export function isFresh(file, ...sources) {
  if (!process.argv.includes("--resume")) return false;
  const at = (f) => { try { return statSync(f).mtimeMs; } catch { return 0; } };
  return at(file) > Math.max(...sources.map((s) => at(path.join(HERE, s))));
}

export async function openStudio() {
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
  const page = await browser.newPage();
  page.on("console", (m) => console.log("  [gpu]", m.text().slice(0, 1500)));
  await page.setContent("<canvas id=c></canvas>");
  await page.evaluate(() => {
    const canvas = document.getElementById("c");
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
    gl.getExtension("EXT_color_buffer_float");
    const VS = `#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;
    const RESOLVE = `#version 300 es
      precision highp float; uniform sampler2D t; uniform float n, exposure, sat; out vec4 o;
      float curve(float x){ x *= exposure; return x * (1.0 + x / 9.0) / (1.0 + x * 0.62); }
      void main(){
        vec4 s = texelFetch(t, ivec2(gl_FragCoord.xy), 0) / n;
        vec3 c = s.a > 0.0 ? s.rgb / s.a : vec3(0.0);
        c = vec3(curve(c.r), curve(c.g), curve(c.b));
        float l = dot(c, vec3(.2126,.7152,.0722)); c = max(mix(vec3(l), c, sat), 0.0);
        o = vec4(pow(min(c, 1.0), vec3(1.0/2.2)), s.a);
      }`;
    const shader = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "compile failed");
      return s;
    };
    const program = (fs) => {
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link failed");
      return p;
    };
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const resolve = program(RESOLVE); const cache = new Map();
    const target = (w, h) => {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fb };
    };
    const set = (p, name, v) => {
      const loc = gl.getUniformLocation(p, name); if (loc === null) return;
      if (v && typeof v === "object" && "int" in v) gl.uniform1i(loc, v.int);
      else if (typeof v === "number") gl.uniform1f(loc, v);
      else if (v.length === 2) gl.uniform2fv(loc, v); else if (v.length === 3) gl.uniform3fv(loc, v); else gl.uniform4fv(loc, v);
    };
    window.compile = (key, src) => { if (!cache.has(key)) cache.set(key, program(src)); };
    window.renderJob = async ({ key, w, h, spp, uniforms, exposure = 0.92, sat = 1.08, quality = 0.9, decal, tiles = 1 }) => {
      const p = cache.get(key); canvas.width = w; canvas.height = h;
      const a = target(w, h), b = target(w, h); let src = a, dst = b;
      let decalTex = null;
      if (decal) {
        const c = new OffscreenCanvas(decal.w, decal.h); const x = c.getContext("2d");
        x.fillStyle = "#000"; x.fillRect(0, 0, decal.w, decal.h); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
        for (const t of decal.text) { x.font = t.font; x.fillText(t.s, t.x, t.y); }
        decalTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, decalTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      }
      gl.useProgram(p); gl.viewport(0, 0, w, h);
      for (const [k, v] of Object.entries(uniforms)) set(p, k, v);
      set(p, "uRes", [w, h]); gl.uniform1i(gl.getUniformLocation(p, "uPrev"), 0); gl.uniform1i(gl.getUniformLocation(p, "uDecal"), 1);
      gl.enable(gl.SCISSOR_TEST);
      for (let i = 0; i < spp; i++) {
        gl.uniform1i(gl.getUniformLocation(p, "uFrame"), i);
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
        // Big pictures are drawn in strips so no single GPU command runs too long.
        for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
          const x0 = Math.floor((tx * w) / tiles), y0 = Math.floor((ty * h) / tiles);
          gl.scissor(x0, y0, Math.ceil(w / tiles) + 1, Math.ceil(h / tiles) + 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (tiles > 1) gl.flush();
        }
        [src, dst] = [dst, src];
        if (i % 4 === 3) { gl.finish(); await new Promise((r) => setTimeout(r, 0)); }
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(resolve); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1f(gl.getUniformLocation(resolve, "n"), spp); gl.uniform1f(gl.getUniformLocation(resolve, "exposure"), exposure); gl.uniform1f(gl.getUniformLocation(resolve, "sat"), sat);
      gl.uniform1i(gl.getUniformLocation(resolve, "t"), 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
      const blob = await new Promise((r) => canvas.toBlob(r, quality === "png" ? "image/png" : "image/webp", quality === "png" ? undefined : quality));
      for (const t of [a, b]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } if (decalTex) gl.deleteTexture(decalTex);
      const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(s);
    };
  });
  return {
    compile: (key, src) => page.evaluate(([k, s]) => window.compile(k, s), [key, src]),
    async render(file, job) {
      const t = Date.now();
      const b64 = await page.evaluate((j) => window.renderJob(j), job);
      await mkdir(path.dirname(file), { recursive: true });
      const bytes = Buffer.from(b64, "base64"); await writeFile(file, bytes);
      return { ms: Date.now() - t, kb: Math.round(bytes.length / 1024) };
    },
    close: () => browser.close(),
  };
}
