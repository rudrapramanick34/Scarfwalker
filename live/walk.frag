#ifdef GL_ES
precision highp float;
#endif
// Scarfwalker live world. P = the world on screen, Q = the world they walk into next.
// 0: walker x,y,height,water  1: vanishing x,y, ground start, speed  2: path width, path offset, motes, picture aspect  3: body  4: rim  5: mote colour  6: mote drift
uniform sampler2D uA, uB, uMan;
uniform vec4 P[7], Q[7], uFit;
uniform vec3 uScarf, uGlow, uGrade;
uniform vec2 uRes, uTilt;
uniform float uT, uFlow, uMix;
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
vec3 world(sampler2D t, vec4 a, vec4 b, vec4 c, vec3 mote, vec2 go, vec2 q) {
  float asp = c.w, d = q.y - b.y, on = smoothstep(b.z, b.z + .05, d);
  if (c.x > 0.) on *= 1. - smoothstep(.94, 1., abs(q.x - b.x) / (c.x * d + c.y));
  vec2 u = q;
  if (a.w > .5) { float k = max(q.y - b.y, 0.); u.x += (sin(q.y * 210. + uT * 2.2) + .6 * sin(q.y * 390. - uT * 3.1)) * k * .012; u.y += sin(q.x * 40. + q.y * 160. + uT * 2.) * k * .008; }
  vec3 still = texture2D(t, vec2(u.x / asp, u.y)).rgb;
  if (on * b.w > .001) {
    float f0 = uFlow, f1 = fract(uFlow + .5), k = 1.5 * b.w * d; vec2 vp = b.xy, r = u - vp;
    vec3 g0 = texture2D(t, vec2((vp.x + r.x / (1. + k * f0)) / asp, vp.y + max(r.y / (1. + k * f0), b.z * .5))).rgb, g1 = texture2D(t, vec2((vp.x + r.x / (1. + k * f1)) / asp, vp.y + max(r.y / (1. + k * f1), b.z * .5))).rgb;
    still = mix(still, mix(g0, g1, abs(2. * f0 - 1.)), on);
  }
  if (c.z > 0.) { vec2 m = q * 15. - go * uT * 15. + vec2(.35 * sin(uT * .5 + q.y * 9.), 0.), i = floor(m); float r = h1(i), z = .5 + .5 * sin(uT * (.6 + r) + r * 60.); vec2 o = fract(m) - .2 - .6 * vec2(h1(i + 7.), h1(i + 13.)); still += mote * step(.62, r) * z * c.z * (exp(-dot(o, o) * 1300.) + .16 * exp(-dot(o, o) * 90.)); }
  return still;
}
vec3 man(vec2 l) { vec2 u = vec2((l.x + .3) / .6, (l.y + 1.02) / 1.04); if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) return vec3(0.); return texture2D(uMan, u).rgb; }
float leg(vec2 l, float side, float ph, float e) {   // seen from behind: the foot swings away, lifts, and comes back down
  float go = sin(ph), up = max(cos(ph), 0.) * .055, y1 = -.012 - .03 * (go * .5 + .5) - up; vec2 a = vec2(side * .052, -.3), b = vec2(side * (.066 - .006 * go), y1 - .02), pa = l - a, ba = b - a; float k = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
  float c = smoothstep(e, -e, length(pa - ba * k) - mix(.05, .034, k)); vec2 f = (l - vec2(b.x + side * .006, y1 - .012)) / vec2(.043, .022 + .012 * up * 18.); return max(c, smoothstep(e * 26., -e * 26., length(f) - 1.) * step(l.y, y1 + .012));
}
float tail(vec2 l, float L, float y0, float am, float ph, float w0, float w1, float e, out float s, out float dist) {
  s = (l.x - .03) / L; float q = clamp(s, 0., 1.), k = pow(q, .7), t = uT * 3.4, y = -1. + y0 - .05 * q + am * k * (sin(6.2 * q + ph - t) + .35 * sin(11. * q + ph * 2. - t * 1.7)), sl = am / L * (6.2 * cos(6.2 * q + ph - t) + 3.8 * cos(11. * q + ph * 2. - t * 1.7)) * k;
  float n = 1. / sqrt(1. + sl * sl), w = .5 * mix(w0, w1, q) * (1. + .12 * sin(9. * q - t)); vec2 o = vec2((s - q) * L, (l.y - y) * n); dist = max(length(o) - w, 0.); return smoothstep(e, -e, abs(o.y) - w) * step(0., s) * smoothstep(1. + e / L + .02 * sin(l.y * 60.), 1. - e / L + .02 * sin(l.y * 60.), s);
}
// colour in rgb, cover in a; glow is added by the caller
vec4 walker(vec2 l, vec3 body, vec3 rim, float e, out vec3 light) {
  float w = uT * 5.2, bob = .01 * abs(cos(w * .5)); vec2 b = l; b.y += bob; b.x += .010 * sin(w * .5) * (-b.y); b.x += .016 * sin(uT * 2.6 + b.y * 7.) * smoothstep(-.62, -.2, b.y) * step(-.2, b.x);
  vec3 m = man(b); float up = man(b - vec2(0., .014)).r, legs = max(leg(l, -1., w * .5, e), leg(l, 1., w * .5 + 3.1416, e));
  float s1, s2, d1, d2, t1 = tail(b, .68, .175, .075, .3, .035, .07, e, s1, d1), t2 = tail(b, .47, .195, .062, 1.2, .03, .055, e, s2, d2);
  float cover = max(m.r, max(m.g, legs)); vec3 c = mix(body, body * 1.7 + .012, m.g * .9); c += clamp(m.r - up, 0., 1.) * rim * (1. + .75 * l.y * .0 - .6 * (l.y + 1.));
  float run = fract(uT * .31) * 1.7 - .3; float cl = max(m.b, max(t1, t2)); float s = t1 > .01 ? s1 : t2 > .01 ? s2 : 0.;
  vec3 dye = uScarf * (.78 + .3 * sin(s * 13. - uT * 3.4 + l.y * 20.)) + uGlow * .16 + (uGlow * .6 + .42) * exp(-pow((s - run) * 7., 2.)) * step(.001, max(t1, t2));
  c = mix(c, dye, cl); cover = max(cover, cl); float d = min(d1, d2); light = uGlow * (exp(-d * 46.) * .42 + exp(-d * 13.) * .3) * (.85 + .2 * sin(uT * 2.1)) * smoothstep(-.25, .12, l.x) * smoothstep(1.02, .7, l.x);
  return vec4(c, cover);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; uv.y = 1. - uv.y; vec2 p = uFit.xy * uv + uFit.zw + uTilt; float asp = P[2].w; vec2 q = vec2(p.x * asp, p.y);
  vec3 c = world(uA, P[0], P[1], P[2], P[5].rgb, P[6].xy, q);
  float m = uMix, z = smoothstep(.2, .8, m);
  if (m > .001) {
    vec2 d = (q - Q[1].xy); float r = length(d) + (n2(d / max(length(d), .001) * 2.5 + 9. + uT * .5) - .5) * .06 * smoothstep(0., .4, m), R = pow(m, 1.6) * 1.15; vec3 b = world(uB, Q[0], Q[1], Q[2], Q[5].rgb, Q[6].xy, q);
    c = mix(c, b, smoothstep(R + .004, R - .004, r)); c += (Q[4].rgb + .1) * (exp(-abs(r - R) * 30.) * .8 + exp(-abs(r - R) * 9.) * .2) * smoothstep(1., .75, m) * smoothstep(0., .05, m);
  }
  c *= uGrade;
  vec4 k = mix(P[0], Q[0], z); vec2 l = (q - k.xy) / k.z; vec3 body = mix(P[3].rgb, Q[3].rgb, z), rim = mix(P[4].rgb, Q[4].rgb, z), lit; float e = .8 * uFit.y / uRes.y / k.z;
  if (l.x > -.9 && l.x < 1.7 && l.y > -1.7 && l.y < 1.35) {
    float g = k.w; vec2 f = l / vec2(.2, .03); c *= 1. - .45 * (1. - g) * exp(-dot(f, f));
    if (g > .01 && l.y > -.02) { vec2 r = vec2(l.x + (sin(l.y * 40. + uT * 3.) + .5 * sin(l.y * 83. - uT * 4.)) * .016 * (.3 + l.y), -l.y - .02); vec4 x = walker(r, body, rim, e * 2., lit); c = mix(c, x.rgb * .8, x.a * g * mix(.9, .2, clamp(l.y, 0., 1.))); c += lit * .35 * g; }
    vec4 x = walker(l, body, rim, e, lit); c = 1. - (1. - clamp(c, 0., 1.)) * (1. - clamp(lit, 0., 1.)); c = mix(c, x.rgb, x.a);
    for (int i = 0; i < 9; i++) { float j = float(i), a = fract(uT * (.14 + .01 * j) + j * .618); vec2 o = l - vec2(.45 + .8 * a, -.88 - (.1 * mod(j, 3.) - .05) * a - .16 * a * a + .04 * sin(uT * 2. + j * 2.)); c += (uGlow + .3) * exp(-dot(o, o) / (.00004 + .00002 * mod(j, 4.))) * sin(3.1416 * a); }
  }
  gl_FragColor = vec4(c + (h1(gl_FragCoord.xy + fract(uT)) - .5) * .012, 1.);
}
