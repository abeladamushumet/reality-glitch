layout(location = 0) in vec4 a_motion;
layout(location = 1) in vec4 a_state;
layout(location = 2) in vec3 a_color;
out vec4 v_color;

uniform sampler2D u_mask;
uniform vec2 u_cells;
uniform float u_time;
uniform float u_aspect;
uniform float u_pointSize;
uniform float u_pointCloud;
uniform float u_life;

void main() {
  float release = a_state.x;
  float seed = a_state.z;
  float lifetime = mix(1.2, 6.5, u_life) * (0.55 + 0.9 * seed);
  float flying = release * (1.0 - smoothstep(0.7, 1.0, a_state.y / lifetime));

  vec2 position = a_motion.xy;
  float resting = 1.0 - smoothstep(0.0, 0.3, release);
  float cloud = 0.0;
  if (u_pointCloud > 0.01) {
    float person = smoothstep(0.35, 0.6, textureLod(u_mask, position, 0.0).r);
    float light = luma(a_color);
    // Brightness stands in for depth, so the cloud gets parallax as it sways.
    float sway = sin(u_time * 0.6) * 0.03;
    position.x += resting * (light - 0.4) * sway;
    position += resting * (vec2(noise(position * 24.0 + u_time * 0.5),
      noise(position * 24.0 - u_time * 0.5)) - 0.5) * 0.008;
    // The room survives as a sparse scatter of dim points.
    float room = step(0.9, seed) * 0.35;
    cloud = u_pointCloud * resting * mix(room, 0.95, person);
  }

  float alpha = max(flying, cloud);
  if (alpha < 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // outside the clip volume
    gl_PointSize = 1.0;
    v_color = vec4(0.0);
    return;
  }
  float speed = length(a_motion.zw);
  float size = u_pointSize * (0.55 + 0.9 * seed) * (1.0 + min(speed, 1.0) * 0.5);
  gl_Position = vec4(position * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = max(size, 1.0);

  vec3 heat = mix(vec3(0.36, 0.95, 0.96), vec3(0.64, 0.45, 1.0), seed);
  vec3 color = mix(a_color * 1.12, heat, clamp(0.16 + speed * 0.85, 0.0, 0.72) * release);
  v_color = vec4(color, alpha);
}
