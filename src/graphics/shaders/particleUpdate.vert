// Moves every particle by one time step. Runs as transform feedback: the results are
// written straight into the next vertex buffer and never leave the GPU.
layout(location = 0) in vec4 a_motion; // position.xy, velocity.xy
layout(location = 1) in vec4 a_state;  // release, age, seed, unused
layout(location = 2) in vec3 a_color;
out vec4 v_motion;
out vec4 v_state;
out vec3 v_color;

uniform sampler2D u_source;
uniform sampler2D u_mask;
uniform vec2 u_cells;
uniform vec2 u_origin;
uniform float u_aspect;
uniform float u_breakup;
uniform float u_dt;
uniform float u_time;
uniform float u_gravity;
uniform float u_turbulence;
uniform float u_life;
uniform vec4 u_hands[2];    // position.xy, velocity.xy
uniform float u_handForce[2];
uniform vec3 u_attract;     // position.xy, strength
uniform vec3 u_explosion;   // position.xy, strength (one frame only)

vec2 homeOf(int id) {
  int columns = int(u_cells.x);
  return (vec2(id % columns, id / columns) + 0.5) / u_cells;
}

// The curl of a noise field has no sinks, so particles swirl instead of clumping.
vec2 curl(vec2 p) {
  const float e = 0.08;
  float up = noise(p + vec2(0.0, e));
  float down = noise(p - vec2(0.0, e));
  float right = noise(p + vec2(e, 0.0));
  float left = noise(p - vec2(e, 0.0));
  return vec2(up - down, left - right) / (2.0 * e);
}

void main() {
  vec2 scale = vec2(u_aspect, 1.0);
  vec2 home = homeOf(gl_VertexID);
  vec2 position = a_motion.xy;
  vec2 velocity = a_motion.zw;
  float release = a_state.x;
  float age = a_state.y;
  float seed = a_state.z;
  vec3 color = a_color;

  float present = step(0.4, textureLod(u_mask, home, 0.0).r);
  float target = releaseAmount(home, u_cells, u_origin, u_aspect, u_breakup) * present;
  float lifetime = mix(1.2, 6.5, u_life) * (0.55 + 0.9 * seed);
  bool wantsLoose = target > 0.5;

  if (release < 0.02) {
    position = home;
    velocity = vec2(0.0);
    age = 0.0;
    color = textureLod(u_source, home, 0.0).rgb;
  }
  if (u_explosion.z > 0.0 && present > 0.5) release = 1.0;

  if (wantsLoose && release < 0.02) {
    velocity = (vec2(hash(vec2(seed, 1.0)), hash(vec2(seed, 2.0))) - 0.5) * 0.22;
  }
  bool flying = wantsLoose || (release > 0.98 && u_breakup > 0.45);

  if (flying) {
    release = min(1.0, release + u_dt * 7.0);
    age += u_dt * (1.0 - 0.9 * u_attract.z);

    vec2 p = position * scale;
    velocity += curl(p * 3.2 + vec2(0.0, u_time * 0.12) + seed * 0.35) * u_turbulence * 0.55 * u_dt;
    velocity.y -= u_gravity * 0.75 * u_dt;

    for (int i = 0; i < 2; i++) {
      vec2 away = (position - u_hands[i].xy) * scale;
      float near = exp(-dot(away, away) / 0.022) * u_handForce[i];
      velocity += u_hands[i].zw * near * 7.0 * u_dt;
      velocity += normalize(away + 1e-4) * near * 1.5 * u_dt;
    }

    vec2 pull = (u_attract.xy - position) * scale;
    float range = length(pull);
    vec2 inward = pull / (range + 0.05);
    // A sideways component makes them orbit the fingertips instead of collapsing to a dot.
    vec2 orbit = vec2(-inward.y, inward.x);
    velocity += (inward * 5.2 + orbit * 2.4) * u_attract.z * (0.6 + seed * 0.8) * u_dt;
    velocity *= exp(-u_dt * (1.1 + 3.4 * u_attract.z));

    if (u_explosion.z > 0.0) {
      vec2 blast = (position - u_explosion.xy) * scale;
      vec2 jitter = (vec2(hash(vec2(seed, 5.0)), hash(vec2(seed, 6.0))) - 0.5) * 0.12;
      velocity += normalize(blast + jitter + 1e-4) * u_explosion.z
        * (0.5 + 1.3 * seed) * exp(-length(blast) * 1.3);
      age = 0.0;
    }
    position += velocity / scale * u_dt;
    if (age > lifetime) release = 0.0;
  } else if (release > 0.0) {
    // Fly home on a critically damped spring, then fade once in place.
    vec2 offset = (home - position) * scale;
    const float stiffness = 38.0;
    velocity += (offset * stiffness - velocity * 2.0 * sqrt(stiffness)) * min(u_dt, 0.03);
    position += velocity / scale * u_dt;
    float arrived = smoothstep(0.05, 0.004, length(offset));
    color = mix(color, textureLod(u_source, home, 0.0).rgb, arrived * 0.2);
    release = max(0.0, release - u_dt * (0.5 + 5.0 * arrived));
  }

  v_motion = vec4(position, velocity);
  v_state = vec4(release, age, seed, 0.0);
  v_color = color;
}
