// r: recent movement with a fading tail. g: brightness, kept for the next comparison.
uniform sampler2D u_source;
uniform sampler2D u_previous;
uniform float u_decay;
in vec2 v_uv;
out vec4 outColor;

void main() {
  float now = luma(tap(u_source, v_uv).rgb);
  vec2 before = tap(u_previous, v_uv).rg;
  float moved = smoothstep(0.05, 0.28, abs(now - before.g));
  outColor = vec4(max(moved, before.r * u_decay - 0.004), now, 0.0, 1.0);
}
