// No texture here has mipmaps. An explicit level keeps Direct3D, which backs WebGL on
// Windows, from needing screen-space derivatives inside branches and loops.
#define tap(image, uv) textureLod(image, uv, 0.0)

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// How far the cell at `home` has come loose, from 0 to 1. The picture and the
// particles both call this, so each block of the body disappears at the moment
// its particle takes off.
float releaseAmount(vec2 home, vec2 grid, vec2 origin, float aspect, float breakup) {
  float chance = hash(floor(home * grid) + 7.0);
  float reach = min(length((home - origin) * vec2(aspect, 1.0)) / 1.1, 1.0);
  return smoothstep(0.0, 0.1, breakup * 1.12 - (0.42 * chance + 0.58 * reach));
}
