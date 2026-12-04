import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GARMENT_MODEL_REGISTRY,
  getSupportedPrintSides,
  resolveRenderProfile,
} from './index.ts';

describe('@ascent/garment-engine registry and rendering profile', () => {
  it('defines print zones and camera presets for all registered garments', () => {
    for (const [id, def] of Object.entries(GARMENT_MODEL_REGISTRY)) {
      assert.equal(def.id, id);
      assert.ok(def.printableZones.front, `${id} must have a front print zone`);
      assert.ok(def.cameraPresets.front, `${id} must have a front camera preset`);
      assert.ok(def.cameraPresets.back, `${id} must have a back camera preset`);
    }
    assert.deepEqual(getSupportedPrintSides('tshirt'), [
      'front',
      'back',
      'left_sleeve',
      'right_sleeve',
    ]);
    assert.deepEqual(getSupportedPrintSides('cap'), ['front', 'back']);
  });

  it('caps DPR and texture resolution for mobile and software WebGL', () => {
    const mobile = resolveRenderProfile({
      viewportWidth: 390,
      devicePixelRatio: 3,
      isTouchDevice: true,
    });
    assert.equal(mobile.tier, 'mobile');
    assert.equal(mobile.maxDpr, 1.5);
    assert.equal(mobile.textureSize, 512);

    const software = resolveRenderProfile({
      viewportWidth: 1440,
      devicePixelRatio: 2,
      isSoftwareWebGL: true,
    });
    assert.equal(software.tier, 'software_fallback');
    assert.equal(software.enableClothShader, false);
    assert.equal(software.enableShadows, false);
  });
});
