in vec4 v_color;
out vec4 outColor;

void main() {
  vec2 offset = gl_PointCoord * 2.0 - 1.0;
  float inside = smoothstep(1.0, 0.45, dot(offset, offset));
  float alpha = v_color.a * inside;
  outColor = vec4(v_color.rgb * alpha, alpha);
}
