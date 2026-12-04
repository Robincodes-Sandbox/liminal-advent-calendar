/* Build a horror's GPU pipelines before it is first drawn. Compiled on first draw, a newly opened
 * door's materials stalled the page for 300 to 900 ms while the GPU process built them in line; built
 * here with createRenderPipelineAsync they compile off the queue and the first draw finds them cached.
 *
 * The compile has to look exactly like the scene pass (its render target, its MRT, the scene's
 * lights, the object's world transform), or the cache keys differ and the real draw compiles again.
 *
 * r187's compileAsync restores the renderer state captured when it was called, after every work
 * item, including after its awaits. Called inside the scene pass's render target that state leaked
 * into the frames rendered meanwhile: the output quad was drawn into the four-target pass with its
 * one-output shader, and WebGPU rejected those pipelines and dropped the frames. Upstream fixed it by
 * saving the state at each begin and restoring that at the matching finish (three.js #35327, fixed by
 * #35359, after r187); patchPrecompileState does the same here and stands down on any other revision.
 *
 * Shadow maps need their own pipelines (the shadow material merged with each object's colour, mask and
 * position nodes), and r187's compileAsync builds override materials only after renderObject has put
 * the merged nodes back, so it builds the wrong ones. The patch keeps a copy of the merged nodes with
 * each queued item and puts them back on the shadow material while that item builds. */
import { REVISION } from 'three/webgpu';

// what renderObject changes on an override material for one object (side travels with the item)
const merged = (m) => ({
  colorNode: m.colorNode, depthNode: m.depthNode, positionNode: m.positionNode, _alphaTest: m._alphaTest,
  alphaMap: m.alphaMap, displacementMap: m.displacementMap, displacementScale: m.displacementScale,
  displacementBias: m.displacementBias, transparent: m.transparent,
});

function patchPrecompileState(renderer) {
  if (REVISION !== '187' || renderer._precompileStatePatched) return false;
  renderer._precompileStatePatched = true;
  const createObjectPipeline = renderer._createObjectPipeline;
  renderer._createObjectPipeline = function (object, material, scene) {
    const queue = this._compilationPromises, n = queue ? queue.length : 0;
    createObjectPipeline.apply(this, arguments);
    if (queue && queue.length > n && material === scene.overrideMaterial) {
      queue[queue.length - 1].override = { source: this._currentSourceMaterial, nodes: merged(material) };
    }
  };
  renderer._beginPreCompile = function (state) {
    const { useFrameBufferTarget, renderTarget, mrt, renderContext, item } = state;
    // what to put back at the matching finish: the state outside the compile, which compile() below
    // records before it sets the scene pass's target (the first work item begins inside that call)
    const outer = this._precompileOuter || {
      renderTarget: this._renderTarget, face: this._activeCubeFace, mip: this._activeMipmapLevel, mrt: this._mrt,
    };
    state.restore = { ...outer, renderContext: this._currentRenderContext, state: this._precompilationState };
    if (useFrameBufferTarget === true) this.setRenderTarget(renderTarget);
    this.setMRT(mrt);
    if (item !== null) { state.materialSide = item.material.side; item.material.side = item.side; }
    if (item !== null && item.override) {
      // the scene's override material, as renderObject left it for this object
      const m = item.material;
      state.overridden = { nodes: merged(m), scene: item.scene.overrideMaterial, source: this._currentSourceMaterial };
      Object.assign(m, item.override.nodes);
      item.scene.overrideMaterial = m;
      this._currentSourceMaterial = item.override.source;
    }
    this._callDepth++;
    if (renderContext !== undefined) this._currentRenderContext = renderContext;
    this._precompilationState = state;
  };
  renderer._finishPreCompile = function () {
    const state = this._precompilationState, r = state.restore;
    this.setRenderTarget(r.renderTarget, r.face, r.mip);
    this.setMRT(r.mrt);
    if (state.overridden) {
      Object.assign(state.item.material, state.overridden.nodes);
      state.item.scene.overrideMaterial = state.overridden.scene;
      this._currentSourceMaterial = state.overridden.source;
      state.overridden = null;
    }
    if (state.item !== null) state.item.material.side = state.materialSide;
    this._currentRenderContext = r.renderContext;
    this._callDepth--;
    this._precompilationState = r.state;
  };
}

/**
 * Returns compile(root, anchor): a promise that settles once every pipeline the scene pass and the
 * shadow maps need for root, as a child of anchor, is built. Compiles run one at a time (concurrent
 * compileAsync calls share the renderer's precompile state in r187).
 */
export function makePrecompiler(renderer, { scenePass, scene, camera }) {
  const shadows = patchPrecompileState(renderer) !== false;
  let queue = Promise.resolve();

  // The shadow passes as the renderer last drew them: their camera, map and material, seen from the
  // scene's onBeforeRender while the shadow material is set.
  const passes = new Map();
  const onBeforeRender = scene.onBeforeRender;
  scene.onBeforeRender = function (r, s, cam) {
    const m = scene.overrideMaterial;
    if (m && m.isShadowPassMaterial && cam !== camera && r._precompilationState === null) {
      passes.set(cam, { camera: cam, material: m, target: r.getRenderTarget(), face: r.getActiveCubeFace(), mip: r.getActiveMipmapLevel(), at: performance.now() });
    }
    return onBeforeRender.apply(this, arguments);
  };

  function pass(root, cam, target, mrt, override) {
    const outer = {
      renderTarget: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(), mip: renderer.getActiveMipmapLevel(), mrt: renderer.getMRT(),
    };
    const sceneOverride = scene.overrideMaterial;
    renderer._precompileOuter = outer;
    renderer.setRenderTarget(target.renderTarget, target.face, target.mip);
    renderer.setMRT(mrt);
    scene.overrideMaterial = override;
    let done;
    try {
      // The work items take the target, MRT and override from here. The first one begins before this
      // returns and owns the renderer until it finishes, so the outer state comes back at its finish.
      done = renderer.compileAsync(root, cam, scene);
    } catch (e) {
      renderer.setRenderTarget(outer.renderTarget, outer.face, outer.mip);
      renderer.setMRT(outer.mrt);
      throw e;
    } finally {
      scene.overrideMaterial = sceneOverride;
    }
    return done.finally(() => { if (renderer._precompileOuter === outer) renderer._precompileOuter = null; });
  }

  // Sets root up to be compiled where it will be drawn and returns the undo. Every part it can show
  // is compiled, wherever it starts: hidden parts and parts outside the view are drawn later and would
  // stall then. With casters, parts that cast no shadow are left out.
  function stage(root, anchor, casters) {
    const changed = [];
    root.traverse((o) => {
      const leaf = (o.isMesh || o.isLine || o.isPoints) && o.children.length === 0;
      const visible = casters && leaf ? o.castShadow === true : true;
      changed.push([o, o.visible, o.frustumCulled]);
      o.visible = visible;
      o.frustumCulled = false;
    });
    // Its world transform under the anchor (the pipeline key holds the winding), without adding it to
    // the scene: compileAsync updates root's matrices from its parent.
    const parent = root.parent;
    if (anchor && !parent) { anchor.updateWorldMatrix(true, false); root.parent = anchor; }
    return () => {
      root.parent = parent;
      for (const [o, visible, culled] of changed) { o.visible = visible; o.frustumCulled = culled; }
    };
  }

  function compileIn(root, anchor, casters, run) {
    const undo = stage(root, anchor, casters);
    try { return run(); } finally { undo(); }
  }

  async function start(root, anchor) {
    await compileIn(root, anchor, false,
      () => pass(root, camera, { renderTarget: scenePass.renderTarget }, scenePass.getMRT(), null));
    if (!shadows) return;
    const now = performance.now();
    for (const [cam, p] of passes) {
      if (now - p.at > 2000) { passes.delete(cam); continue; } // a light no longer drawn
      await compileIn(root, anchor, true, () => pass(root, cam, { renderTarget: p.target, face: p.face, mip: p.mip }, null, p.material));
    }
  }

  function compile(root, anchor) {
    const run = queue.then(() => start(root, anchor));
    queue = run.catch(() => {});
    return run;
  }
  compile.warm = (draw, onProgress) => {
    const run = queue.then(() => warm(renderer, scene, draw, onProgress));
    queue = run.catch(() => {});
    return run;
  };
  return compile;
}

// Gives the main thread back. The loader draws in its own worker, so slices can run to just under the
// 50 ms that counts as a long task and continue in a new task straight away, rather than wait a frame.
const SLICE = 40;
const breathe = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((resolve) => setTimeout(resolve, 0)));

/* Builds every pipeline the first frames draw before the frame loop starts. The first draw of the
 * whole frame (scene pass with its MRT, shadow maps, every post-processing quad) built its node graphs
 * and pipelines in line: 140 pipelines and 1.1 to 2 s of main thread in one task, the page frozen.
 *
 * draw() renders a frame the way the loop will. While it runs, any object whose nodes or pipeline
 * aren't built yet is queued exactly as compileAsync queues it (with the render target, MRT, render
 * context and shadow override of the pass it was met in) instead of being built and drawn. The queue
 * is then built the way compileAsync builds its own: node graphs on the main thread in slices of up to
 * 40 ms, pipelines with createRenderPipelineAsync. A pass whose quad wasn't built isn't
 * rendered, so the passes it feeds are only met on the next draw; draw runs again until one queues
 * nothing. Everything is drawn whatever its frustum, so turning the camera later doesn't stall. */
async function warm(renderer, scene, draw, onProgress = () => {}) {
  // WebGL stays with the build in line: its pipelines poll for the link once a frame, and r187 can
  // release a program it is still polling, so the wait never ends. The loader keeps moving regardless.
  if (REVISION !== '187' || !renderer.backend.isWebGPUBackend) return;
  const direct = renderer._renderObjectDirect;
  const nodes = renderer._nodes, pipelines = renderer._pipelines;
  let items = [];
  renderer._renderObjectDirect = function (object, material, scene, camera, lightsNode, group, clippingContext, passId) {
    const ro = this._objects.get(object, material, scene, camera, lightsNode, this._currentRenderContext, clippingContext, passId);
    const built = nodes.get(ro).nodeBuilderState !== undefined || nodes.nodeBuilderCache.has(nodes.getForRenderCacheKey(ro));
    if (built && pipelines.get(ro).pipeline !== undefined) return direct.apply(this, arguments);
    const queue = this._compilationPromises;
    this._compilationPromises = items;
    try { this._createObjectPipeline(object, material, scene, camera, lightsNode, group, clippingContext, passId); } finally { this._compilationPromises = queue; }
    // the lights as this pass sees them: the lights node is shared by every render of the scene with
    // this camera and keeps whichever lights the last one set, and its cache key goes into the object's
    items[items.length - 1].lights = lightsNode.getLights().slice();
  };
  const culled = [];
  scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
  const compiling = new Set();
  let queued = 0, done = 0, last = performance.now();
  const report = () => onProgress(queued ? done / queued : 0);
  let lights = null;
  const begin = (item) => {
    renderer._beginPreCompile(item.precompilationState);
    lights = item.lightsNode.getLights();
    item.lightsNode.setLights(item.lights);
  };
  const finish = (item) => {
    item.lightsNode.setLights(lights);
    renderer._finishPreCompile();
  };
  let item = null;
  const yieldNow = async () => {
    if (performance.now() - last < SLICE) return;
    finish(item);
    await breathe(); last = performance.now();
    begin(item);
  };
  try {
    for (let pass = 0; pass < 12; pass++) {
      items = [];
      draw();
      if (items.length === 0) break;
      queued += items.length; report();
      await breathe(); last = performance.now();
      for (item of items) {
        item.precompilationState.item = item;
        begin(item);
        const pending = [];
        try {
          const ro = renderer._objects.get(item.object, item.material, item.scene, item.camera, item.lightsNode, item.renderContext, item.clippingContext, item.passId);
          ro.drawRange = item.object.geometry.drawRange;
          ro.group = item.group;
          await nodes.getForRenderAsync(ro, yieldNow);
          renderer._geometries.updateForRender(ro);
          nodes.updateForRender(ro);
          renderer._bindings.updateForRender(ro);
          pipelines.getForRender(ro, pending);
        } finally {
          finish(item);
        }
        const p = Promise.all(pending).catch(() => {}).then(() => { compiling.delete(p); done++; report(); });
        compiling.add(p);
        while (compiling.size >= 16) await Promise.race(compiling);
        if (performance.now() - last >= SLICE) { await breathe(); last = performance.now(); }
      }
    }
    // a pipeline that never settles holds nothing up: the frame loop skips what isn't ready
    await Promise.race([Promise.all(compiling), new Promise((resolve) => setTimeout(resolve, 10000))]);
  } finally {
    renderer._renderObjectDirect = direct;
    for (const o of culled) o.frustumCulled = true;
  }
}
