// Shows the finished frame. A freeze lands with a short shudder, then holds still.
uniform sampler2D u_frame;
uniform float u_shudder;
uniform float u_time;
in vec2 v_uv;
out vec4 outColor;

void main() {
  float band = floor(v_uv.y * 28.0);
  float roll = hash(vec2(band, floor(u_time * 14.0)));
  float slide = (roll - 0.5) * step(0.62, roll) * 0.12 * u_shudder;
  vec2 uv = v_uv + vec2(slide, 0.0);
  outColor = vec4(
    tap(u_frame, uv + vec2(0.01 * u_shudder, 0.0)).r,
    tap(u_frame, uv).g,
    tap(u_frame, uv - vec2(0.01 * u_shudder, 0.0)).b,
    1.0
  );
}
