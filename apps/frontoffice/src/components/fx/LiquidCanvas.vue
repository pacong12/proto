<script setup lang="ts">
/**
 * A flowing liquid gradient drawn by one WebGL fragment shader (domain-warped noise). The
 * pointer stirs it: the flow swirls around the cursor, harder the faster it moves, and the
 * swirl trails behind as the smoothed pointer catches up.
 *
 * Cheap by design: it renders at a fraction of device resolution, stops while off screen or in
 * a hidden tab, draws a single still frame under prefers-reduced-motion, and falls back to a
 * CSS gradient where WebGL is unavailable. It never takes pointer events.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useIsDark } from '@/composables/useIsDark';

const props = withDefaults(
  defineProps<{
    /** Overall strength of the colour, 0..1. */
    intensity?: number;
    /** Whether the pointer stirs the liquid. */
    interactive?: boolean;
    /** Render scale relative to CSS pixels (lower is cheaper and softer). */
    resolution?: number;
  }>(),
  { intensity: 1, interactive: true, resolution: 0.5 },
);

const isDark = useIsDark();
const canvas = ref<HTMLCanvasElement | null>(null);
const failed = ref(false);

// Brand pink #E7239F with a violet counter-colour, tuned per theme so text stays readable.
const palette = computed(() =>
  isDark.value
    ? { base: [0.02, 0.0, 0.04], a: [0.3, 0.08, 0.62], b: [0.95, 0.16, 0.66], hi: [1, 0.85, 1] }
    : {
        base: [0.97, 0.955, 0.99],
        a: [0.7, 0.6, 0.98],
        b: [0.96, 0.44, 0.78],
        hi: [1, 1, 1],
      },
);

const fallbackStyle = computed(() =>
  isDark.value
    ? 'radial-gradient(60% 80% at 75% 30%, rgba(231,35,159,0.28), transparent 70%), radial-gradient(50% 70% at 20% 90%, rgba(70,30,140,0.35), transparent 70%)'
    : 'radial-gradient(60% 80% at 75% 30%, rgba(245,160,215,0.55), transparent 70%), radial-gradient(50% 70% at 20% 90%, rgba(200,190,245,0.7), transparent 70%)',
);

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uStir;uniform float uInt;
uniform vec3 uBase;uniform vec3 uA;uniform vec3 uB;uniform vec3 uHi;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){v+=a*n(p);p=r*p*2.02;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y)*1.6;
  vec2 m=vec2(uMouse.x*asp,uMouse.y)*1.6;
  vec2 d=p-m;float fall=exp(-dot(d,d)*1.8);
  float ang=fall*(0.9+uStir*2.2);float c=cos(ang),s=sin(ang);
  p=m+mat2(c,-s,s,c)*d;
  float t=uTime*.06;
  vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(5.2,1.3)-t));
  vec2 r=vec2(fbm(p+3.5*q+vec2(1.7,9.2)+t*1.4),fbm(p+3.5*q+vec2(8.3,2.8)-t));
  float f=fbm(p+3.*r);
  vec3 col=uBase;
  col=mix(col,uA,smoothstep(.15,.75,f)*uInt);
  col=mix(col,uB,smoothstep(.4,.95,r.x*f*1.7)*uInt);
  col+=uHi*pow(smoothstep(.55,1.,q.y*f*1.5),3.)*.3*uInt;
  col+=uB*fall*(.12+uStir*.2)*uInt;
  col+=(h(gl_FragCoord.xy+uTime)-.5)/255.*2.;
  gl_FragColor=vec4(col,1.);
}`;

let gl: WebGLRenderingContext | null = null;
let raf = 0;
let visible = true;
let io: IntersectionObserver | null = null;
let ro: ResizeObserver | null = null;
const start = performance.now();
const mouse = { x: 0.7, y: 0.6, tx: 0.7, ty: 0.6, stir: 0 };
const reduced =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const u: Record<string, WebGLUniformLocation | null> = {};

function compile(type: number, src: string): WebGLShader | null {
  if (!gl) return null;
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
}

function init(): boolean {
  const el = canvas.value;
  if (!el) return false;
  gl = el.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return false;
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return false;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  for (const k of ['uRes', 'uTime', 'uMouse', 'uStir', 'uInt', 'uBase', 'uA', 'uB', 'uHi'])
    u[k] = gl.getUniformLocation(prog, k);
  return true;
}

function resize(): void {
  const el = canvas.value;
  if (!el || !gl) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2) * props.resolution;
  el.width = Math.max(1, Math.round(el.clientWidth * scale));
  el.height = Math.max(1, Math.round(el.clientHeight * scale));
  gl.viewport(0, 0, el.width, el.height);
  if (reduced) draw(start);
}

function draw(now: number): void {
  if (!gl || !canvas.value) return;
  mouse.x += (mouse.tx - mouse.x) * 0.06;
  mouse.y += (mouse.ty - mouse.y) * 0.06;
  mouse.stir *= 0.95;
  const pal = palette.value;
  gl.uniform2f(u.uRes, canvas.value.width, canvas.value.height);
  gl.uniform1f(u.uTime, (now - start) / 1000);
  gl.uniform2f(u.uMouse, mouse.x, mouse.y);
  gl.uniform1f(u.uStir, Math.min(mouse.stir, 1));
  gl.uniform1f(u.uInt, props.intensity);
  gl.uniform3fv(u.uBase, pal.base);
  gl.uniform3fv(u.uA, pal.a);
  gl.uniform3fv(u.uB, pal.b);
  gl.uniform3fv(u.uHi, pal.hi);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function loop(now: number): void {
  raf = 0;
  if (!visible || document.hidden) return;
  draw(now);
  raf = requestAnimationFrame(loop);
}

function play(): void {
  if (!reduced && !raf && visible && !document.hidden) raf = requestAnimationFrame(loop);
}

function onPointer(e: PointerEvent): void {
  const el = canvas.value;
  if (!el) return;
  const r = el.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width;
  const ny = 1 - (e.clientY - r.top) / r.height;
  mouse.stir += Math.hypot(nx - mouse.tx, ny - mouse.ty) * 6;
  mouse.tx = nx;
  mouse.ty = ny;
}

function onVisibility(): void {
  if (!document.hidden) play();
}

onMounted(() => {
  if (!init()) {
    failed.value = true;
    return;
  }
  resize();
  ro = new ResizeObserver(resize);
  if (canvas.value) ro.observe(canvas.value);
  io = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    play();
  });
  if (canvas.value) io.observe(canvas.value);
  if (props.interactive && !reduced)
    window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  if (reduced) draw(start);
  else play();
});

// A still frame must be redrawn when the theme flips.
watch(palette, () => reduced && draw(start));

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  io?.disconnect();
  ro?.disconnect();
  window.removeEventListener('pointermove', onPointer);
  document.removeEventListener('visibilitychange', onVisibility);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  gl = null;
});
</script>

<template>
  <div
    v-if="failed"
    class="absolute inset-0 pointer-events-none"
    :style="{ background: fallbackStyle }"
    aria-hidden="true"
  />
  <canvas
    v-else
    ref="canvas"
    class="absolute inset-0 h-full w-full pointer-events-none"
    aria-hidden="true"
  />
</template>
