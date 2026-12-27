import common from './common.glsl?raw';
import compose from './compose.frag?raw';
import discard from './discard.frag?raw';
import fade from './fade.frag?raw';
import finish from './finish.frag?raw';
import fullscreen from './fullscreen.vert?raw';
import ingest from './ingest.frag?raw';
import mask from './mask.frag?raw';
import motion from './motion.frag?raw';
import particleDrawFragment from './particleDraw.frag?raw';
import particleDrawVertex from './particleDraw.vert?raw';
import particleUpdateVertex from './particleUpdate.vert?raw';
import plate from './plate.frag?raw';
import present from './present.frag?raw';
import store from './store.frag?raw';
import trails from './trails.frag?raw';

const withCommon = (body: string) =>
  `#version 300 es\nprecision highp float;\nprecision highp int;\n${common}\n${body}`;

export const fullscreenVertex = fullscreen;

export const passes = {
  ingest: withCommon(ingest),
  mask: withCommon(mask),
  motion: withCommon(motion),
  plate: withCommon(plate),
  store: withCommon(store),
  compose: withCommon(compose),
  trails: withCommon(trails),
  finish: withCommon(finish),
  present: withCommon(present),
  fade: withCommon(fade),
};
export type PassName = keyof typeof passes;

export const particleShaders = {
  update: withCommon(particleUpdateVertex),
  updateFragment: discard,
  draw: withCommon(particleDrawVertex),
  drawFragment: withCommon(particleDrawFragment),
};
