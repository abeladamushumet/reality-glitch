// Learns the room behind the person: every pixel is remembered while nobody covers
// it. Areas that were never seen are filled in from their surroundings, a little
// further each frame. Alpha: 1 = seen, 0.5 = filled in, 0 = unknown.
uniform sampler2D u_source;
uniform sampler2D u_mask;
uniform sampler2D u_previous;
uniform float u_rate;
uniform float u_aspect;
uniform float u_time;
in vec2 v_uv;
out vec4 outColor;

vec4 fillFromSurroundings(vec4 previous) {
  vec4 total = vec4(0.0);
  ivec2 size = textureSize(u_previous, 0);
  float turn = u_time * 2.4;
  for (int i = 0; i < 8; i++) {
    float angle = float(i) * 0.7853982 + turn;
    float radius = mix(0.012, 0.045, fract(float(i) * 0.618));
    vec2 offset = vec2(cos(angle) / u_aspect, sin(angle)) * radius;
    // Exact texels: linear filtering would blend known colours with unknown black ones.
    ivec2 texel = clamp(ivec2((v_uv + offset) * vec2(size)), ivec2(0), size - 1);
    vec4 neighbour = texelFetch(u_previous, texel, 0);
    total += vec4(neighbour.rgb, 1.0) * step(0.25, neighbour.a);
  }
  if (total.a < 1.0) return previous;
  vec3 average = total.rgb / total.a;
  return vec4(mix(average, previous.rgb, previous.a > 0.25 ? 0.75 : 0.0), 0.5);
}

// The mask trails fast movement slightly, so keep clear of the person by a margin.
float personNearby() {
  float nearby = tap(u_mask, v_uv).r;
  for (int i = 0; i < 8; i++) {
    float angle = float(i) * 0.7853982;
    vec2 offset = vec2(cos(angle) / u_aspect, sin(angle)) * 0.022;
    nearby = max(nearby, tap(u_mask, v_uv + offset).r);
  }
  return nearby;
}

void main() {
  vec4 previous = tap(u_previous, v_uv);
  float uncovered = 1.0 - smoothstep(0.02, 0.2, personNearby());
  if (uncovered < 0.6) {
    outColor = previous.a > 0.75 ? previous : fillFromSurroundings(previous);
    return;
  }
  vec3 seen = tap(u_source, v_uv).rgb;
  // The first sighting is taken as is; after that the plate follows lighting slowly.
  float rate = previous.a > 0.75 ? u_rate * uncovered : 1.0;
  outColor = vec4(mix(previous.rgb, seen, rate), 1.0);
}
