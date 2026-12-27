uniform sampler2D u_current;
uniform sampler2D u_previous;
uniform float u_keep;
in vec2 v_uv;
out vec4 outColor;

void main() {
  vec3 now = tap(u_current, v_uv).rgb;
  vec3 before = tap(u_previous, v_uv).rgb;
  // Bright traces linger and shift towards violet as they fade. The constant
  // subtraction clears the last few levels that 8-bit decay would leave behind.
  vec3 fading = max(before * u_keep * vec3(0.985, 0.97, 1.0) - 0.006, 0.0);
  outColor = vec4(max(mix(now, before, u_keep * 0.35), fading), 1.0);
}
