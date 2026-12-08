/* HDR output where the display has it. Three r187's WebGPURenderer presents extended range when it
 * is built with `outputType: HalfFloatType` (an rgba16float canvas configured with toneMapping
 * 'extended') and its output colour space is Extended sRGB (the sRGB transfer, unclamped). The
 * recipe is upstream's examples/webgpu_hdr.html. WebGL 2 has no extended canvas in three, so it stays
 * SDR whatever is asked.
 *
 * ?hdr=on forces it (for checking the configuration on an SDR screen, where values above 1 clip),
 * ?hdr=off forces SDR. Otherwise it follows `(dynamic-range: high)` at load.
 *
 * `outputWhite` is where the tone curve lands its shoulder: 1 in SDR, HEADROOM in HDR, so lightning
 * cores, the lantern's glare and the door lamps go brighter than paper white and everything below
 * about 0.8 is exactly as it is in SDR. */
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { ExtendedSRGBColorSpace, ExtendedSRGBColorSpaceImpl } from 'three/addons/math/ColorSpaces.js';

const params = new URLSearchParams(location.search);
const ask = params.get('hdr');
const mobileHdrOff = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const HDR_DISPLAY = typeof matchMedia === 'function' && matchMedia('(dynamic-range: high)').matches;
// On mobile OLED phones, keep SDR 8-bit canvas by default (saves half framebuffer bandwidth) unless ?hdr=on.
const want = ask === 'on' || (ask !== 'off' && HDR_DISPLAY && !mobileHdrOff);
/** Brightest output in HDR, in multiples of SDR white: about 1.6 stops, inside what Mac EDR and
 * most HDR phones give at ordinary brightness. */
export const HEADROOM = 3;

export let HDR = false;
export const outputWhite = uniform(1);

/** Options for the WebGPURenderer constructor. */
export const hdrRendererOptions = () => (want && !params.has('webgl') && typeof navigator !== 'undefined' && navigator.gpu
  ? { outputType: THREE.HalfFloatType } : {});

/** After renderer.init(): switches the output to Extended sRGB if the WebGPU backend took the
 * half-float canvas. Returns whether HDR is on. */
export function applyHDR(renderer) {
  HDR = !!(want && renderer.backend.isWebGPUBackend && renderer.backend.parameters.outputType === THREE.HalfFloatType);
  if (HDR) {
    THREE.ColorManagement.define({ [ExtendedSRGBColorSpace]: ExtendedSRGBColorSpaceImpl });
    renderer.outputColorSpace = ExtendedSRGBColorSpace;
  }
  outputWhite.value = HDR ? HEADROOM : 1;
  return HDR;
}
