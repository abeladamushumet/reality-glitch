// Dims the particle layer between frames, which leaves a tail behind each particle.
uniform sampler2D u_previous;
uniform float u_keep;
in vec2 v_uv;
out vec4 outColor;

void main() {
  outColor = max(tap(u_previous, v_uv) * u_keep - 0.008, 0.0);
}
