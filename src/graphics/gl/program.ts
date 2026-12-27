type UniformValue = number | boolean | readonly number[] | Float32Array;

interface UniformSlot {
  location: WebGLUniformLocation;
  type: number;
  size: number;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('The GPU refused to create a shader.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compilation failed:\n${log}`);
  }
  return shader;
}

/** A linked program whose uniforms are set by name. */
export class Program {
  readonly handle: WebGLProgram;
  private readonly uniforms = new Map<string, UniformSlot>();

  constructor(
    private readonly gl: WebGL2RenderingContext,
    vertexSource: string,
    fragmentSource: string,
    feedbackVaryings?: readonly string[],
  ) {
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    this.handle = gl.createProgram();
    gl.attachShader(this.handle, vertex);
    gl.attachShader(this.handle, fragment);
    if (feedbackVaryings) {
      gl.transformFeedbackVaryings(this.handle, feedbackVaryings, gl.INTERLEAVED_ATTRIBS);
    }
    gl.linkProgram(this.handle);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Shader linking failed:\n${gl.getProgramInfoLog(this.handle)}`);
    }
    this.collectUniforms();
  }

  use() {
    this.gl.useProgram(this.handle);
    return this;
  }

  /** Uniforms the compiler optimised away are skipped, as GLSL itself does. */
  set(name: string, value: UniformValue) {
    const { gl } = this;
    const slot = this.uniforms.get(name);
    if (!slot) return this;
    const { location, type, size } = slot;
    if (typeof value === 'boolean') gl.uniform1i(location, value ? 1 : 0);
    else if (typeof value === 'number') {
      if (type === gl.FLOAT) gl.uniform1f(location, value);
      else gl.uniform1i(location, value);
    } else if (type === gl.FLOAT) gl.uniform1fv(location, value, 0, size);
    else if (type === gl.FLOAT_VEC2) gl.uniform2fv(location, value, 0, size * 2);
    else if (type === gl.FLOAT_VEC3) gl.uniform3fv(location, value, 0, size * 3);
    else if (type === gl.FLOAT_VEC4) gl.uniform4fv(location, value, 0, size * 4);
    else throw new Error(`Uniform ${name} has an unsupported type.`);
    return this;
  }

  texture(name: string, unit: number, texture: WebGLTexture, target: number = this.gl.TEXTURE_2D) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, texture);
    return this.set(name, unit);
  }

  dispose() {
    this.gl.deleteProgram(this.handle);
  }

  private collectUniforms() {
    const { gl } = this;
    const count = gl.getProgramParameter(this.handle, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(this.handle, i);
      const location = info && gl.getUniformLocation(this.handle, info.name);
      if (!info || !location) continue;
      this.uniforms.set(info.name.replace('[0]', ''), {
        location,
        type: info.type,
        size: info.size,
      });
    }
  }
}
