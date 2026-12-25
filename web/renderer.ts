// Project a small isometric mesh into CSS pixels. One draw call per map,
// with a Canvas path for machines where a WebGL context is unavailable.
export type Point = [number, number];
export type Tower = {
  x: number;
  y: number;
  h: number;
  size: number;
  selected: boolean;
};
export type Island = {
  x: number;
  y: number;
  active: boolean;
  color: string;
  towers: Tower[];
};
type Color = [number, number, number, number];
function shade(hex: string, k: number, alpha = 1): Color {
  const rgb = parseInt(hex.slice(1), 16);
  return [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
    .map((v) => (k > 1 ? v + (255 - v) * (k - 1) : v * k))
    .concat(alpha) as Color;
}

export class Renderer {
  private gl: WebGLRenderingContext | null;
  private ctx?: CanvasRenderingContext2D;
  private vertices: number[] = [];
  constructor(private canvas: HTMLCanvasElement) {
    const gl = (this.gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    }));
    if (!gl) {
      this.ctx = canvas.getContext("2d")!;
      return;
    }
    const program = gl.createProgram()!;
    function shader(type: number, src: string) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, src);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS))
        throw Error(gl!.getShaderInfoLog(shader)!);
      gl!.attachShader(program, shader);
    }
    shader(
      gl.VERTEX_SHADER,
      "attribute vec2 p; attribute vec4 c; varying vec4 color; void main(){color=vec4(c.rgb/255.,c.a);gl_Position=vec4(p,0.,1.);}",
    );
    shader(
      gl.FRAGMENT_SHADER,
      "precision mediump float; varying vec4 color; void main(){gl_FragColor=color;}",
    );
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    for (const [name, n, offset] of [
      ["p", 2, 0],
      ["c", 4, 8],
    ] as const) {
      const i = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, offset);
    }
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(
      gl.SRC_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE,
      gl.ONE_MINUS_SRC_ALPHA,
    );
  }
  get backend() {
    return this.gl ? "WebGL" : "Canvas";
  }
  private quad(pts: Point[], c: Color) {
    const ctx = this.ctx;
    if (ctx) {
      ctx.fillStyle = "rgba(" + c.join(",") + ")";
      ctx.beginPath();
      for (const p of pts) ctx.lineTo(...p);
      ctx.closePath();
      ctx.fill();
    } else {
      for (const i of [0, 1, 2, 2, 3, 0]) {
        const [x, y] = pts[i];
        this.vertices.push(
          (x * 2) / this.width - 1,
          1 - (y * 2) / this.height,
          ...c,
        );
      }
    }
  }
  private width = 1;
  private height = 1;
  draw(islands: Island[], width: number, height: number) {
    this.width = width;
    this.height = height;
    const scale = Math.min(
      2,
      4096 / width,
      4096 / height,
      Math.sqrt(12000000 / (width * height)),
    );
    this.canvas.width = width * scale;
    this.canvas.height = height * scale;
    this.ctx?.scale(scale, scale);
    this.vertices = [];
    const diamond = (x: number, y: number, d: number, c: Color) =>
      this.quad(
        [
          [x - d, y],
          [x, y - d * 0.49],
          [x + d, y],
          [x, y + d * 0.49],
        ],
        c,
      );
    const block = (
      x: number,
      y: number,
      d: number,
      h: number,
      color: string,
      k: number,
    ) => {
      const r = d * 0.49;
      this.quad(
        [
          [x - d, y],
          [x, y + r],
          [x, y + r - h],
          [x - d, y - h],
        ],
        shade(color, 0.76 * k),
      );
      this.quad(
        [
          [x, y + r],
          [x + d, y],
          [x + d, y - h],
          [x, y + r - h],
        ],
        shade(color, 0.46 * k),
      );
      diamond(x, y - h, d, shade(color, 1.17 * k));
    };
    for (const { x, y, color, towers, active } of islands) {
      for (let j = 9; j > 0; j--)
        diamond(
          x,
          y + 10,
          118 + j * 4,
          shade(color, 0.9, active ? 0.023 : 0.011),
        );
      block(x, y + 13, 116, 12, color, 0.37);
      diamond(x, y, 116, shade(color, active ? 1.25 : 0.83));
      diamond(x, y, 113, shade(color, 0.29));
      diamond(x, y, 108, shade("#111622", 1));
      diamond(x, y, 106, shade(color, 0.21));
      for (let j = -4; j <= 4; j++) {
        for (let i = -4; i <= 4; i++)
          diamond(x + 11 * (i - j), y + 5.4 * (i + j), 1.6, shade(color, 0.63));
      }
      for (const t of towers) {
        const { x, y, size: d, h, selected } = t;
        if (selected) diamond(x, y, d + 6, shade(color, 1.9));
        block(x, y, d, h, color, selected ? 1.24 : 1);
        for (let a = 6; a < h - 4; a += 7) {
          for (const dir of [-1, 1]) {
            const left = x + dir * 1.6;
            const right = x + dir * (d - 1.6);
            const base = y + d * 0.49 - a;
            this.quad(
              [
                [left, base],
                [right, base - d * 0.49 + 1.5],
                [right, base - d * 0.49 + 3.6],
                [left, base + 2.1],
              ],
              shade(color, dir === 1 ? 0.28 : 0.52),
            );
          }
        }
        diamond(x, y - h, d - 2, shade(color, selected ? 1.9 : 1.02));
        diamond(x, y - h, d * 0.61, shade(color, selected ? 1.41 : 1.23));
        if (selected) {
          diamond(x, y - h, 6, shade("#ffffff", 1));
        }
      }
    }
    const gl = this.gl;
    if (gl) {
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(this.vertices),
        gl.DYNAMIC_DRAW,
      );
      gl.drawArrays(gl.TRIANGLES, 0, this.vertices.length / 6);
    }
  }
}
