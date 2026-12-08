const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../space/universe.js'), 'utf8');
const start = source.indexOf('  function placeLabels(');
const end = source.indexOf('\n  function draw(', start);
assert.ok(start >= 0 && end > start);
const script = new vm.Script(source.slice(start, end) + '\nplaceLabels;');
const three = import('../space/vendor/three.module.min.js');

async function scene(width, height) {
  const THREE = await three;
  const camera = new THREE.PerspectiveCamera(44, width / height, .1, 1000);
  camera.position.z = 10;
  camera.updateMatrixWorld();
  const languageBounds = { x: 18, y: 18, width: width - 36, height: width < 700 ? 100 : 60 };
  languageBounds.bottom = languageBounds.y + languageBounds.height;
  const moons = [-1, 1].map(x => ({
    world: new THREE.Vector3(x, 100, 0),
    halfWidth: 52, halfHeight: 22,
    labelNudge: new THREE.Vector2(),
    button: { style: {} },
  }));
  const place = script.runInNewContext({ THREE, camera, width, height, languageBounds, moons, projected: new THREE.Vector3() });
  const boxes = () => moons.map(moon => ({
    left: Number.parseFloat(moon.button.style.left) - moon.halfWidth,
    right: Number.parseFloat(moon.button.style.left) + moon.halfWidth,
    top: Number.parseFloat(moon.button.style.top) - moon.halfHeight,
    bottom: Number.parseFloat(moon.button.style.top) + moon.halfHeight,
  }));
  return { moons, place, boxes, languageBounds };
}

for (const [width, height] of [[1440, 900], [390, 844], [844, 390], [320, 568]]) {
  test(`labels above the viewport stay below the header at ${width}x${height}`, async () => {
    const { place, boxes, languageBounds } = await scene(width, height);
    for (let i = 0; i < 120; i++) place(1 / 60, false);
    const [a, b] = boxes();
    for (const box of [a, b]) {
      assert.ok(box.left >= 0 && box.right <= width);
      assert.ok(box.top >= languageBounds.bottom + 5.99, JSON.stringify(box));
      assert.ok(box.bottom <= height);
    }
    assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  });
}

test('labels return to their moons after leaving the top edge', async () => {
  const { moons, place, boxes, languageBounds } = await scene(390, 844);
  for (let i = 0; i < 120; i++) place(1 / 60, false);
  const pinned = boxes().map(box => box.top);
  moons.forEach((moon, i) => moon.world.set(i ? 2 : -2, -1, 0));
  for (let i = 0; i < 120; i++) place(1 / 60, false);
  boxes().forEach((box, i) => {
    assert.ok(box.top > pinned[i] + 100);
    assert.ok(box.top > languageBounds.bottom);
    assert.ok(box.left >= 0 && box.right <= 390 && box.bottom <= 844);
  });
});
