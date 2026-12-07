// Run-start lens: a WebGL overlay that re-draws the arena canvas's own pixels
// through a fisheye bulge that relaxes back to a flat picture.
// Without WebGL the overlay stays hidden and the plain arena shows through.

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D u_tex;
uniform vec2 u_aspect;
uniform float u_bulge;
varying vec2 v_uv;
vec2 lens(vec2 p, float k) {
  vec2 q = p * u_aspect;
  float r2 = dot(q, q) / dot(u_aspect, u_aspect);
  // Fisheye: the centre is magnified and pushes the picture out towards the corners.
  return p * (1.0 - k + k * r2) * 0.5 + 0.5;
}
void main() {
  vec2 p = v_uv * 2.0 - 1.0;
  // A slight colour split at the rim, like the edge of a real lens.
  float r = texture2D(u_tex, lens(p, u_bulge * 1.04)).r;
  float g = texture2D(u_tex, lens(p, u_bulge)).g;
  float b = texture2D(u_tex, lens(p, u_bulge * 0.96)).b;
  gl_FragColor = vec4(r, g, b, 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'lens shader');
  return shader;
}

export function createIntroLens(overlay) {
  let gl = null;
  let uniforms = null;
  let failed = false;
  const setup = () => {
    if (gl || failed) return !!gl;
    try {
      gl = overlay.getContext('webgl', {alpha: false, antialias: false, preserveDrawingBuffer: false});
      if (!gl) throw new Error('no webgl');
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('lens link');
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'a_pos');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      uniforms = {
        aspect: gl.getUniformLocation(program, 'u_aspect'),
        bulge: gl.getUniformLocation(program, 'u_bulge'),
      };
      return true;
    } catch (err) {
      failed = true;
      gl = null;
      return false;
    }
  };
  return {
    // bulge: 0 = flat, towards 1 = the centre swallows the screen.
    render(source, bulge) {
      if (!source.width || !source.height || !setup()) return false;
      if (overlay.width !== source.width || overlay.height !== source.height) {
        overlay.width = source.width;
        overlay.height = source.height;
      }
      gl.viewport(0, 0, overlay.width, overlay.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      const aspect = source.width / source.height;
      gl.uniform2f(uniforms.aspect, aspect, 1);
      gl.uniform1f(uniforms.bulge, bulge);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      overlay.style.visibility = 'visible';
      return true;
    },
    hide() {
      overlay.style.visibility = 'hidden';
    },
  };
}
