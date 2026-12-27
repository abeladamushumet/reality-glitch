// Everything that sits on top of the picture: characters, particles, outline, screen texture.
uniform sampler2D u_picture;
uniform sampler2D u_particles;
uniform sampler2D u_mask;
uniform sampler2D u_glyphAtlas;
uniform float u_time;
uniform float u_aspect;
uniform float u_tickRate;
uniform float u_calm;
uniform float u_glyphs;
uniform float u_outline;
uniform float u_noise;
uniform float u_scanlines;
uniform float u_particlesVisible;
in vec2 v_uv;
out vec4 outColor;

const float ATLAS_GRID = 8.0;
const vec3 VIOLET = vec3(0.55, 0.36, 1.0);
const vec3 CYAN = vec3(0.36, 0.95, 0.96);

vec3 fallingCharacters(vec3 picture) {
  float rows = 44.0;
  vec2 grid = vec2(floor(rows * u_aspect * 1.5), rows);
  vec2 cell = floor(v_uv * grid);
  vec2 inside = fract(v_uv * grid);
  vec2 centre = (cell + 0.5) / grid;

  float column = hash(vec2(cell.x, 1.0));
  float speed = mix(3.0, 9.0, column) * mix(1.0, 0.5, u_calm);
  float spacing = mix(18.0, 42.0, hash(vec2(cell.x, 2.0)));
  // 0 at the head of a falling strand, rising towards 1 along its tail.
  float tail = fract((cell.y + u_time * speed) / spacing + column * 7.0);
  float rain = pow(1.0 - tail, 3.0);
  float head = smoothstep(1.4 / spacing, 0.0, tail);

  float change = floor(u_time * mix(0.6, 3.0, hash(cell + 4.0)) + rain * 2.0);
  float index = floor(hash(cell + change * 13.0) * ATLAS_GRID * ATLAS_GRID);
  vec2 slot = vec2(mod(index, ATLAS_GRID), floor(index / ATLAS_GRID));
  float ink = tap(u_glyphAtlas, (slot + inside) / ATLAS_GRID).a;

  float light = luma(tap(u_picture, centre).rgb);
  float person = tap(u_mask, centre).r;
  float shape = smoothstep(0.03, 0.75, light);
  float level = mix(rain * 0.4 + shape * 0.1, shape * 1.15 + 0.22 + rain * 0.3, person);
  vec3 ramp = mix(VIOLET * 0.75, CYAN, smoothstep(0.1, 0.65, level));
  vec3 glow = ramp;
  ramp = mix(ramp, vec3(0.94, 1.0, 1.0), smoothstep(0.7, 1.1, level) + head * 0.6);
  vec3 page = vec3(0.012, 0.01, 0.028) + glow * shape * 0.26 * person;
  return page + ramp * ink * (level * 1.25 + head * 0.35);
}

float edgeAt(float radius) {
  vec2 r = vec2(radius / u_aspect, radius);
  float total = 0.0;
  for (int i = 0; i < 8; i++) {
    float angle = float(i) * 0.7853982;
    total += tap(u_mask, v_uv + vec2(cos(angle), sin(angle)) * r).r;
  }
  float average = total / 8.0;
  // Highest where half the ring is inside the person: on the outline itself.
  return 4.0 * average * (1.0 - average);
}

void main() {
  vec3 color = tap(u_picture, v_uv).rgb;
  if (u_glyphs > 0.01) color = mix(color, fallingCharacters(color), min(u_glyphs, 1.0));

  if (u_outline > 0.01) {
    float line = smoothstep(0.55, 1.0, edgeAt(0.0045));
    float glow = edgeAt(0.024) * 0.42 + edgeAt(0.011) * 0.4;
    vec3 tint = mix(CYAN, VIOLET, 0.5 + 0.5 * sin(v_uv.y * 5.0 + u_time * 0.8));
    color += (tint * glow + mix(tint, vec3(1.0), 0.55) * line) * u_outline;
  }

  if (u_particlesVisible > 0.5) {
    vec4 particles = tap(u_particles, v_uv);
    color = color * (1.0 - particles.a * 0.75) + particles.rgb;
  }

  if (u_noise > 0.01) {
    float tick = floor(u_time * u_tickRate);
    float grain = hash(floor(v_uv * vec2(640.0 * u_aspect, 640.0)) + floor(u_time * 24.0) * 7.0) - 0.5;
    vec2 block = floor(v_uv * vec2(18.0 * u_aspect, 30.0) * (1.0 + floor(hash(vec2(tick)) * 3.0)));
    float broken = step(1.0 - 0.09 * u_noise * (1.0 - 0.7 * u_calm), hash(block + tick * 3.0));
    vec3 blockColor = color.brg * 1.15 + (hash(block + 2.0) - 0.5) * 0.3;
    color = mix(color, blockColor, broken) + grain * 0.24 * u_noise * (1.0 - 0.5 * u_calm);
  }

  if (u_scanlines > 0.01) {
    float line = 0.5 + 0.5 * sin(v_uv.y * 360.0 * 6.2831853 * 0.5);
    float roll = smoothstep(0.0, 0.12, fract(v_uv.y * 0.6 + u_time * 0.07));
    color *= 1.0 - u_scanlines * (0.34 * line + 0.1 * (1.0 - roll) * (1.0 - u_calm));
  }
  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
