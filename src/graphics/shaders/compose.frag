// The main effect pass: bends the picture, separates person and room, adds echoes.
uniform sampler2D u_source;
uniform sampler2D u_mask;
uniform sampler2D u_motion;
uniform sampler2D u_plate;
uniform sampler2D u_moment;
uniform highp sampler2DArray u_history;

uniform float u_time;
uniform float u_aspect;
uniform float u_tickRate;
uniform vec2 u_cells;
uniform vec2 u_origin;
uniform float u_breakup;
uniform vec3 u_echoLayers;

uniform float u_aberration;
uniform float u_rgbSplit;
uniform float u_rgbKick;
uniform float u_pixelate;
uniform float u_tear;
uniform float u_wave;
uniform float u_displace;
uniform float u_motionWarp;
uniform float u_silhouette;
uniform float u_dissolve;
uniform float u_ghost;
uniform float u_pointCloud;
uniform float u_backdrop;
uniform float u_personOnly;

uniform float u_hasMoment;
uniform vec2 u_momentOffset;
uniform float u_frozenSplit;
uniform float u_frozenEchoes;

in vec2 v_uv;
out vec4 outColor;

const vec3 VIOLET = vec3(0.64, 0.5, 1.0);
const vec3 CYAN = vec3(0.36, 0.88, 0.9);

vec2 pixelGrid(vec2 uv) {
  if (u_pixelate < 0.01) return uv;
  float rows = mix(240.0, 26.0, pow(u_pixelate, 0.6));
  vec2 grid = vec2(floor(rows * u_aspect), rows);
  return (floor(uv * grid) + 0.5) / grid;
}

vec2 tearOffset(vec2 uv) {
  float tick = floor(u_time * u_tickRate);
  float offset = 0.0;
  // Two band sizes at once: broad slabs with thin slivers cut through them.
  for (int i = 0; i < 2; i++) {
    float layer = float(i);
    float bands = mix(9.0, 46.0, layer);
    float drift = hash(vec2(tick, layer)) * 4.0;
    float band = floor(uv.y * bands + drift);
    float roll = hash(vec2(band, tick + layer * 17.0));
    float fires = step(1.0 - u_tear * mix(0.42, 0.24, layer), roll);
    offset += fires * (hash(vec2(band + 3.0, tick)) - 0.5) * mix(0.3, 0.14, layer) * u_tear;
  }
  return vec2(offset, 0.0);
}

vec2 flowOffset(vec2 uv) {
  vec2 wave = vec2(
    sin(uv.y * 19.0 + u_time * 2.3) + 0.5 * sin(uv.y * 43.0 - u_time * 3.1),
    0.6 * sin(uv.x * 15.0 - u_time * 1.9)
  ) * 0.014 * u_wave;
  vec2 p = uv * vec2(u_aspect, 1.0) * 3.4;
  vec2 field = vec2(noise(p + u_time * 0.35), noise(p + 31.0 - u_time * 0.3)) - 0.5;
  vec2 displacement = field * 0.17 * u_displace;
  float moved = tap(u_motion, uv).r;
  vec2 churn = vec2(noise(uv * 38.0 + u_time * 4.0), noise(uv * 38.0 + 9.0 - u_time * 4.0)) - 0.5;
  return wave + displacement + churn * moved * 0.24 * u_motionWarp;
}

// Slices of the body slide sideways and stretch while the room stays put.
vec2 bodyOffset(vec2 uv) {
  if (u_silhouette < 0.01) return vec2(0.0);
  float tick = floor(u_time * u_tickRate * 0.7);
  float band = floor(uv.y * 34.0 + hash(vec2(tick, 5.0)) * 3.0);
  float fires = step(1.0 - 0.55 * u_silhouette, hash(vec2(band, tick)));
  float slide = (hash(vec2(band, tick + 11.0)) - 0.5) * 0.26 * fires;
  float sway = sin(uv.y * 26.0 + u_time * 5.0) * 0.012;
  return vec2((slide + sway) * u_silhouette, 0.0);
}

vec2 splitOffset(vec2 uv) {
  vec2 fromCentre = uv - 0.5;
  vec2 lens = fromCentre * dot(fromCentre, fromCentre) * 0.09 * u_aberration;
  float shift = 0.016 * u_rgbSplit + 0.075 * u_rgbKick * u_rgbKick;
  return lens + vec2(shift, shift * 0.12);
}

vec3 sampleSplit(vec2 uv, vec2 split) {
  return vec3(
    tap(u_source, uv + split).r,
    tap(u_source, uv).g,
    tap(u_source, uv - split).b
  );
}

vec3 roomAt(vec2 uv) {
  vec4 plate = tap(u_plate, uv);
  vec3 live = tap(u_source, uv).rgb;
  // For the first few frames nothing is known yet, so the picture is faded down instead.
  vec3 behind = mix(live * 0.12 + vec3(0.02, 0.018, 0.035), plate.rgb, smoothstep(0.0, 0.5, plate.a));
  return mix(live, behind, smoothstep(0.04, 0.35, tap(u_mask, uv).r));
}

vec3 dimmed(vec3 room) {
  vec3 grey = vec3(luma(room)) * vec3(0.55, 0.52, 0.72);
  return mix(room, grey * 0.22, u_backdrop);
}

vec3 echoes(vec3 base, float personHere) {
  if (u_ghost < 0.01) return base;
  vec3 result = base;
  for (int i = 2; i >= 0; i--) {
    float age = float(i + 1);
    vec2 uv = v_uv + vec2(sin(u_time * 0.9 + age * 2.1), cos(u_time * 0.7 + age)) * 0.006 * age;
    vec4 past = tap(u_history, vec3(uv, u_echoLayers[i]));
    vec3 tint = mix(CYAN, VIOLET, float(i) * 0.5);
    float light = smoothstep(0.02, 0.8, luma(past.rgb));
    float weight = past.a * u_ghost * (0.85 - 0.2 * float(i)) * (1.0 - personHere);
    result = mix(result, tint * (0.12 + light * 1.1), weight * 0.8);
  }
  return result;
}

vec4 momentAt(vec2 uv, float split) {
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec4(0.0);
  vec4 left = tap(u_moment, uv + vec2(split, 0.0));
  vec4 centre = tap(u_moment, uv);
  vec4 right = tap(u_moment, uv - vec2(split, 0.0));
  // Each channel carries its own mask, so the fringes reach past the outline.
  vec3 color = vec3(left.r * left.a, centre.g * centre.a, right.b * right.a);
  return vec4(color, max(centre.a, max(left.a, right.a) * 0.75));
}

vec3 frozenMoment(vec3 base, float personHere) {
  if (u_hasMoment < 0.01) return base;
  vec3 result = base;
  vec2 uv = v_uv - u_momentOffset;
  float split = 0.028 * u_frozenSplit;
  for (int i = 3; i >= 1; i--) {
    float order = float(i);
    vec4 echo = momentAt(uv - vec2(0.075 * order * u_frozenEchoes, 0.0), split);
    vec3 tint = mix(CYAN, VIOLET, order / 3.0) * (0.15 + luma(echo.rgb));
    result = mix(result, tint, echo.a * u_frozenEchoes * 0.5 / order * (1.0 - personHere));
  }
  vec4 still = momentAt(uv, split);
  return mix(result, still.rgb, still.a * u_hasMoment * (1.0 - personHere * 0.94));
}

void main() {
  vec2 split = splitOffset(v_uv);
  vec2 warp = tearOffset(v_uv) + flowOffset(v_uv);
  vec2 pictureUv = pixelGrid(v_uv + warp);
  vec3 picture = sampleSplit(pictureUv, split);

  float separate = max(
    max(max(u_personOnly, u_backdrop), max(u_silhouette, u_dissolve)),
    max(max(u_breakup * 20.0, u_pointCloud), max(u_ghost, u_hasMoment))
  );
  if (separate > 0.01) {
    vec2 personUv = pixelGrid(v_uv + warp + bodyOffset(v_uv));
    vec3 person = sampleSplit(personUv, split);
    float presence = tap(u_mask, personUv).r;
    // The displaced colour channels need coverage too, or the fringes would be cut off.
    float fringe = max(tap(u_mask, personUv + split).r, tap(u_mask, personUv - split).r);
    presence = max(presence, fringe * min(1.0, length(split) * 60.0) * 0.8);

    float loose = releaseAmount(personUv, u_cells, u_origin, u_aspect, u_breakup);
    float body = presence * (1.0 - max(loose, u_pointCloud));

    float grain = noise(personUv * vec2(u_aspect, 1.0) * 26.0 + u_time * 0.25) * 0.65
      + hash(floor(personUv * u_cells * 0.5)) * 0.35;
    float cut = u_dissolve * 0.95;
    float edge = smoothstep(cut + 0.07, cut, grain) * smoothstep(cut - 0.07, cut, grain);
    body *= smoothstep(cut - 0.015, cut + 0.015, grain + step(u_dissolve, 0.005));

    vec2 roomUv = mix(pictureUv, v_uv, u_personOnly);
    vec3 room = dimmed(roomAt(roomUv));
    room = echoes(room, presence);
    room = frozenMoment(room, presence);
    vec3 layered = mix(room, person, body);
    layered += mix(CYAN, VIOLET, noise(personUv * 9.0)) * edge * presence * step(0.01, u_dissolve) * 1.1;
    picture = mix(picture, layered, smoothstep(0.0, 0.25, separate));
  }
  outColor = vec4(picture, 1.0);
}
