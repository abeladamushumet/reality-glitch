// Brings a camera frame, or a stored one while time runs backwards, into the pipeline.
uniform sampler2D u_video;
uniform highp sampler2DArray u_history;
uniform float u_historyLayer; // negative = live
uniform bool u_mirror;
in vec2 v_uv;
out vec4 outColor;

void main() {
  if (u_historyLayer >= 0.0) {
    outColor = vec4(tap(u_history, vec3(v_uv, u_historyLayer)).rgb, 1.0);
    return;
  }
  vec2 uv = u_mirror ? vec2(1.0 - v_uv.x, v_uv.y) : v_uv;
  // Some decoders pad the outermost pixels with garbage, so stay just inside the frame.
  vec2 inset = 1.5 / vec2(textureSize(u_video, 0));
  outColor = vec4(tap(u_video, clamp(uv, inset, 1.0 - inset)).rgb, 1.0);
}
