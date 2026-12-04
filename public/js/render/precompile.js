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

  return function compile(root, anchor) {
    const run = queue.then(() => start(root, anchor));
    queue = run.catch(() => {});
    return run;
  };
}
