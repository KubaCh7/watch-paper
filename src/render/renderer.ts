import { getDevice, type DeviceId } from '../../shared/devices';
import { hexToRgb, resolveStops, styleIndex, GAP_SIDES, LEAK_SIDES, LIGHT_MODES, OVERLAY_IDS, type WallpaperState } from '../../shared/state';
import { FRAG, VERT } from './shader';

export class WebGLUnavailableError extends Error {}

/**
 * One WebGL2 context renders everything (preview, strip, thumbnails, export) into its own
 * canvas; callers copy the pixels out with drawImage or read them as a PNG blob.
 */
export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private loc = new Map<string, WebGLUniformLocation | null>();
  private tex: WebGLTexture;
  private texKey: string | null = null;
  private texAspect = 1;

  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      antialias: false,
      premultipliedAlpha: false,
      alpha: false,
    });
    if (!gl) throw new WebGLUnavailableError('WebGL2 is not available');
    this.gl = gl;
    this.prog = this.link(VERT, FRAG);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(this.prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.texParams();
  }

  get info(): { renderer: string; version: string } {
    const gl = this.gl;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)),
      version: String(gl.getParameter(gl.VERSION)),
    };
  }

  private texParams() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private link(vs: string, fs: string): WebGLProgram {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader error');
      return sh;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link error');
    gl.useProgram(p);
    return p;
  }

  private u(name: string) {
    if (!this.loc.has(name)) this.loc.set(name, this.gl.getUniformLocation(this.prog, name));
    return this.loc.get(name)!;
  }

  /** Upload an imported photo; `key` avoids re-uploading the same image. */
  setImage(key: string | null, img: TexImageSource | null, aspect = 1) {
    if (key === this.texKey) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (img) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    }
    this.texParams();
    this.texKey = key;
    this.texAspect = aspect;
  }

  /** Render `state` for `device` at width x height pixels into this.canvas. */
  render(state: WallpaperState, device: DeviceId, width: number, height: number): HTMLCanvasElement {
    const gl = this.gl;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.prog);
    const stops = resolveStops(state).flatMap((hex) => hexToRgb(hex).map((v) => v / 255));
    gl.uniform2f(this.u('uRes'), w, h);
    gl.uniform1f(this.u('uStyle'), styleIndex(state.style));
    gl.uniform1f(this.u('uSeed'), state.seed);
    gl.uniform3fv(this.u('uStops'), new Float32Array(stops));
    gl.uniform1f(this.u('uScale'), state.layout.scale);
    gl.uniform2f(this.u('uOffset'), state.layout.offsetX, -state.layout.offsetY);
    gl.uniform1f(this.u('uRot'), (state.layout.rotation * Math.PI) / 180);
    const src = state.light.source;
    // With a light source on, styles that shade by angle take it from the source's position.
    const angle = src.on ? Math.atan2(0.5 - src.y, src.x - 0.5) : (state.light.angle * Math.PI) / 180;
    gl.uniform1f(this.u('uLightAngle'), angle);
    gl.uniform1f(this.u('uLight'), state.light.strength);
    gl.uniform1f(this.u('uContrast'), state.light.contrast);
    gl.uniform1f(this.u('uGloss'), state.light.gloss);
    gl.uniform1f(this.u('uGrain'), state.finish.grain);
    gl.uniform1f(this.u('uVignette'), state.finish.vignette);
    gl.uniform1f(this.u('uOled'), state.finish.oled);
    gl.uniform1f(this.u('uSharp'), state.finish.sharpness);
    gl.uniform1f(this.u('uShapeA'), state.shape.a);
    gl.uniform1f(this.u('uShapeB'), state.shape.b);
    gl.uniform1f(this.u('uLayers'), state.layout.layers);
    gl.uniform1f(this.u('uGap'), state.layout.gap);
    gl.uniform1fv(this.u('uGaps[0]'), new Float32Array(state.layout.gaps));
    gl.uniform1f(this.u('uGapSide'), GAP_SIDES.indexOf(state.layout.gapSide));
    gl.uniform2f(this.u('uFlip'), state.layout.flipX ? -1 : 1, state.layout.flipY ? -1 : 1);
    gl.uniform1f(this.u('uGlow'), state.light.glow);
    gl.uniform1f(this.u('uSrcOn'), src.on ? 1 : 0);
    gl.uniform1f(this.u('uSrcMode'), LIGHT_MODES.indexOf(src.mode));
    gl.uniform1f(this.u('uSrcI'), src.intensity);
    gl.uniform1f(this.u('uSrcSpread'), src.spread);
    gl.uniform3fv(this.u('uSrcColor'), lightColor(src.color, src.warmth));
    gl.uniform2f(this.u('uSrcPos'), src.x, src.y);
    gl.uniform1f(this.u('uPaper'), state.finish.paper);
    gl.uniform1f(this.u('uMatte'), state.finish.matte);
    gl.uniform1f(this.u('uWash'), state.finish.wash);
    gl.uniform3fv(this.u('uWashColor'), hexToRgb(state.finish.washColor).map((v) => v / 255));
    gl.uniform1f(this.u('uLeak'), state.finish.leak);
    gl.uniform1f(this.u('uLeakSide'), LEAK_SIDES.indexOf(state.finish.leakSide));
    gl.uniform1f(this.u('uOverlay'), OVERLAY_IDS.indexOf(state.layout.overlay));
    gl.uniform1f(this.u('uCorner'), getDevice(device).cornerRatio);
    const useImage = state.source === 'image' && this.texKey !== null && this.texKey === state.imageId;
    gl.uniform1f(this.u('uUseImage'), useImage ? 1 : 0);
    gl.uniform1f(this.u('uImageAspect'), this.texAspect);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.u('uImage'), 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.canvas;
  }

  /** Render and copy into a 2D canvas of the same size. */
  renderTo(target: HTMLCanvasElement, state: WallpaperState, device: DeviceId) {
    this.render(state, device, target.width, target.height);
    const ctx = target.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(this.canvas, 0, 0);
  }

  async renderPng(state: WallpaperState, device: DeviceId, width: number, height: number): Promise<Uint8Array> {
    this.render(state, device, width, height);
    const blob = await new Promise<Blob | null>((res) => this.canvas.toBlob(res, 'image/png'));
    if (!blob) throw new Error('Could not encode PNG');
    return new Uint8Array(await blob.arrayBuffer());
  }
}

/** Light colour shifted warm (amber) or cool (blue) around warmth 0.5. */
function lightColor(hex: string, warmth: number): number[] {
  const c = hexToRgb(hex).map((v) => v / 255);
  const k = (warmth - 0.5) * 2;
  const tint = k >= 0 ? [1, 0.72, 0.42] : [0.55, 0.75, 1];
  const a = Math.abs(k) * 0.7;
  return c.map((v, i) => v * (1 - a + a * tint[i]));
}

let shared: Renderer | null = null;
let failure: Error | null = null;

export function getRenderer(): Renderer | null {
  if (shared || failure) return shared;
  try {
    shared = new Renderer();
  } catch (e) {
    failure = e as Error;
    console.error('[renderer]', e);
  }
  return shared;
}

export function rendererError(): Error | null {
  return failure;
}
