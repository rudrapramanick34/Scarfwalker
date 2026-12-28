/** Runs live/walk.frag in a canvas. Shared by the iPhone app and the test page. */
export const DYE = { red: [[.84, .11, .13], [1, .2, .14]], blue: [[.16, .41, .91], [.25, .55, 1]], gold: [[.96, .7, .13], [1, .71, .17]], black: [[.17, .15, .19], [.6, .36, 1]] };
/** Light through the day, from the phone's own clock. */
export function grade(h) { const K = [[0, .64, .65, .78], [5, .66, .66, .79], [6.5, 1, .86, .84], [9, 1.03, 1, .96], [12, 1.05, 1.04, 1.02], [16, 1.04, 1, .95], [18.5, 1.04, .9, .84], [20.5, .84, .79, .84], [24, .64, .65, .78]]; let i = 0; while (h > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = (h - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(n => a[n] + (b[n] - a[n]) * t); }
export const pack = m => [m.x * m.asp, m.y, m.h, m.water, m.vx * m.asp, m.vy, m.y0, m.speed, m.wedge, m.off, m.amt, m.asp, ...m.body, 0, ...m.rim, 0, ...m.mote, 0, ...m.go, 0, 0];
/** Fills the screen with the picture and keeps the traveler in view on every shape of screen. */
export function fit(w, h, m) { const s = w / h; if (s < m.asp) { const k = s / m.asp; return [k, 1, Math.min(Math.max(m.x - k * .5, 0), 1 - k), 0]; } const k = m.asp / s; return [1, k, 0, Math.min(Math.max(m.y - m.h * .5 - k * .56, 0), 1 - k)]; }
export function scene(canvas, frag, man) {
  const g = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" }); if (!g) throw new Error("no webgl");
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}")); g.attachShader(p, sh(g.FRAGMENT_SHADER, frag)); g.bindAttribLocation(p, 0, "a"); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  const u = n => g.getUniformLocation(p, n), U = Object.fromEntries(["uA", "uB", "uMan", "P", "Q", "uFit", "uScarf", "uGlow", "uGrade", "uRes", "uTilt", "uT", "uFlow", "uMix"].map(n => [n, u(n)]));
  const tex = (img, old) => { const t = old || g.createTexture(); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; };
  let A = tex(man), B = A, a = null, b = null, mix = 0, dye = "red"; const M = A; const bind = (n, t, loc) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(loc, n); };
  return {
    get ready() { return !!a; }, get walking() { return !!b; }, set scarf(v) { if (DYE[v]) dye = v; },
    /** Shows a world. After the first one, they walk into the next through a widening gate of light. */
    show(img, meta, cut) { if (!a || cut) { if (a) { if (b) g.deleteTexture(B); g.deleteTexture(A); b = null; mix = 0; } A = tex(img); a = meta; B = A; } else { if (b) { if (A !== B) g.deleteTexture(A); A = B; a = b; } B = tex(img); b = meta; mix = .0001; } },
    draw(t, dt, hour) {
      if (!a) return; if (b && (mix += dt / 7) >= 1) { g.deleteTexture(A); A = B; a = b; b = null; mix = 0; } const w = canvas.width, h = canvas.height; g.viewport(0, 0, w, h); bind(0, A, U.uA); bind(1, B, U.uB); bind(2, M, U.uMan);
      g.uniform4fv(U.P, pack(a)); g.uniform4fv(U.Q, pack(b || a)); g.uniform4fv(U.uFit, fit(w, h, a)); g.uniform3fv(U.uScarf, DYE[dye][0]); g.uniform3fv(U.uGlow, DYE[dye][1]); g.uniform3fv(U.uGrade, grade(hour)); g.uniform2f(U.uRes, w, h); g.uniform2f(U.uTilt, 0, 0); g.uniform1f(U.uT, t % 628.31853); g.uniform1f(U.uFlow, t / 3.6 % 1); g.uniform1f(U.uMix, mix); g.drawArrays(g.TRIANGLES, 0, 3);
    }, lost: () => g.isContextLost(), set mix(v) { mix = v; }
  };
}
