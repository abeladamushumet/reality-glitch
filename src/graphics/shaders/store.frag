// Packs picture and mask into one texel, for the frame history and frozen moments.
uniform sampler2D u_source;
uniform sampler2D u_mask;
in vec2 v_uv;
out vec4 outColor;

void main() {
  outColor = vec4(tap(u_source, v_uv).rgb, tap(u_mask, v_uv).r);
}
