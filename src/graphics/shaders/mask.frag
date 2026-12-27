// Refines the model's soft mask: edges snap to the picture, flicker is averaged out.
uniform sampler2D u_rawMask;
uniform sampler2D u_previous;
uniform sampler2D u_source;
uniform highp sampler2DArray u_history;
uniform float u_historyLayer;
uniform vec2 u_texel;
uniform bool u_mirror;
uniform bool u_available;
uniform float u_blend;
in vec2 v_uv;
out vec4 outColor;

void main() {
  if (!u_available) {
    // Without segmentation the whole picture is the subject.
    outColor = vec4(1.0);
    return;
  }
  if (u_historyLayer >= 0.0) {
    outColor = vec4(tap(u_history, vec3(v_uv, u_historyLayer)).a);
    return;
  }

  vec3 centre = tap(u_source, v_uv).rgb;
  float total = 0.0;
  float weights = 0.0;
  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      vec2 uv = v_uv + vec2(x, y) * u_texel * 1.6;
      vec3 difference = tap(u_source, uv).rgb - centre;
      float similar = exp(-dot(difference, difference) * 42.0);
      float near = exp(-float(x * x + y * y) * 0.16);
      float weight = similar * near + 0.002;
      vec2 maskUv = u_mirror ? vec2(1.0 - uv.x, uv.y) : uv;
      total += tap(u_rawMask, maskUv).r * weight;
      weights += weight;
    }
  }
  float refined = smoothstep(0.32, 0.72, total / weights);
  float previous = tap(u_previous, v_uv).r;
  // Large changes are real movement and must not lag; small ones are flicker.
  float blend = max(u_blend, smoothstep(0.25, 0.7, abs(refined - previous)));
  outColor = vec4(mix(previous, refined, blend));
}
