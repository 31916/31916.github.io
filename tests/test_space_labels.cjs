const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../site/space/universe.js'), 'utf8');
const start = source.indexOf('  function placeLabels(');
const end = source.indexOf('\n  function draw(', start);
assert.ok(start >= 0 && end > start);
const script = new vm.Script(source.slice(start, end) + '\nplaceLabels;');
const three = import('../site/space/vendor/three.module.min.js');

async function scene(width, height, count = 2) {
  const THREE = await three;
  const camera = new THREE.PerspectiveCamera(44, width / height, .1, 1000);
  camera.position.z = 10;
  camera.updateMatrixWorld();
  const languageBounds = { x: 18, y: 18, width: width - 36, height: width < 700 ? 100 : 60 };
  languageBounds.bottom = languageBounds.y + languageBounds.height;
  const moons = Array.from({ length: count }, (_, i) => ({
    world: new THREE.Vector3(i ? 1 : -1, 100, 0),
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
  const at = (moon, x, y) => moon.world.set(x, y, .9).unproject(camera);
  return { moons, place, boxes, languageBounds, at, camera, THREE };
}

function visibleAndSeparated(boxes, width, height, headerBottom, context) {
  boxes.forEach((box, i) => {
    assert.ok(box.left >= 5.98 && box.right <= width - 5.98 && box.top >= headerBottom + 5.98 && box.bottom <= height - 5.98,
      `${context}: label ${i} outside safe area: ${JSON.stringify(box)}`);
    boxes.slice(i + 1).forEach(other => {
      assert.ok(box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top,
        `${context}: overlapping labels: ${JSON.stringify([box, other])}`);
    });
  });
}

const directions = [[0, 4], [-4, 0], [4, 0], [0, -4], [-4, 4], [4, 4], [-4, -4], [4, -4]];
for (const [width, height] of [[1440, 900], [390, 844], [844, 390], [320, 568]]) {
  test(`four clustered labels remain readable at every edge and corner at ${width}x${height}`, async () => {
    for (const [x, y] of directions) {
      const { moons, place, boxes, languageBounds, at } = await scene(width, height, 4);
      moons.forEach((moon, i) => {
        moon.halfWidth = [62.2265625, 58.5546875, 70.9375, 57.828125][i];
        at(moon, x + i * .001, y + i * .001);
      });
      for (let frame = 0; frame < 120; frame++) {
        place(1 / 60, false);
        visibleAndSeparated(boxes(), width, height, languageBounds.bottom, `${x},${y}, frame ${frame}`);
      }
    }
  });

  test(`labels track a six-second excursion and return without snapping at ${width}x${height}`, async () => {
    for (const [x, y] of directions) {
      const { moons, place, boxes, languageBounds, at } = await scene(width, height, 4);
      const start = [[-.65, .25], [.65, .25], [-.65, -.45], [.65, -.45]];
      moons.forEach((moon, i) => at(moon, ...start[i]));
      for (let frame = 0; frame < 120; frame++) place(1 / 60, false);
      const resting = boxes();
      let previous = resting;
      for (let frame = 0; frame <= 540; frame++) {
        const scatter = frame <= 360 ? Math.sin(Math.PI * frame / 360) ** 2 : 0;
        moons.forEach((moon, i) => at(moon,
          start[i][0] + (x - start[i][0]) * scatter,
          start[i][1] + (y - start[i][1]) * scatter));
        place(1 / 60, false);
        const current = boxes();
        visibleAndSeparated(current, width, height, languageBounds.bottom, `${x},${y}, frame ${frame}`);
        current.forEach((box, i) => {
          const movement = Math.hypot(box.left - previous[i].left, box.top - previous[i].top);
          assert.ok(movement < Math.max(width, height) * .05, `${x},${y}, frame ${frame}: jump ${movement}`);
        });
        previous = current;
      }
      boxes().forEach((box, i) => {
        assert.ok(Math.hypot(box.left - resting[i].left, box.top - resting[i].top) < .1, 'label did not return to its moon');
      });
    }
  });
}

test('labels use the same camera framing as the rendered moons', async () => {
  const { camera, moons, at, place, boxes } = await scene(1440, 900, 1);
  camera.setViewOffset(1440, 900, 120, -70, 1440, 900);
  at(moons[0], .2, -.2);
  place(1 / 60, true);
  const [box] = boxes();
  assert.ok(Math.abs((box.left + box.right) / 2 - 864) < .02);
  assert.ok(Math.abs((box.top + box.bottom) / 2 - 574) < .02);
});

test('labels stay visible when scattered moons cross the camera near plane', async () => {
  const { moons, place, boxes, languageBounds } = await scene(390, 844, 4);
  for (const z of [9.8, 9.95, 10, 10.05, 11]) {
    moons.forEach((moon, i) => moon.world.set((i - 1.5) * .001, 1, z));
    place(1 / 60, false);
    visibleAndSeparated(boxes(), 390, 844, languageBounds.bottom, `near plane z=${z}`);
  }
});

test('longer labels are separated immediately after a language change', async () => {
  const { moons, place, boxes, languageBounds } = await scene(320, 568, 4);
  for (let frame = 0; frame < 120; frame++) place(1 / 60, false);
  moons.forEach(moon => { moon.halfWidth = 70.9375; });
  place(1 / 60, false);
  visibleAndSeparated(boxes(), 320, 568, languageBounds.bottom, 'longer translated labels');
});

test('varied edge placements keep all four labels visible and separated', async () => {
  let seed = 31916;
  const random = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390], [320, 568]]) {
    const { moons, place, boxes, languageBounds, at } = await scene(width, height, 4);
    moons.forEach((moon, i) => { moon.halfWidth = [50.2265625, 50.5546875, 58.9375, 47.828125][i]; });
    for (let sample = 0; sample < 3000; sample++) {
      moons.forEach(moon => {
        at(moon, (random() - .5) * 12, (random() - .5) * 12);
        moon.labelNudge.set(0, 0);
      });
      place(1 / 60, false);
      visibleAndSeparated(boxes(), width, height, languageBounds.bottom, `${width}x${height}, sample ${sample}`);
    }
  }
});

test('varied return paths stay separated and settle within one pixel', async () => {
  let seed = 31916;
  const random = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390], [320, 568]]) {
    for (let sample = 0; sample < 16; sample++) {
      const { moons, place, boxes, languageBounds, at } = await scene(width, height, 4);
      const start = [[-.65, .25], [.65, .25], [-.65, -.45], [.65, -.45]];
      const target = moons.map(() => [(random() - .5) * 10, (random() - .5) * 10]);
      moons.forEach((moon, i) => at(moon, ...start[i]));
      for (let frame = 0; frame < 120; frame++) place(1 / 60, false);
      const resting = boxes();
      let previous = resting;
      for (let frame = 0; frame <= 540; frame++) {
        const amount = frame <= 360 ? Math.sin(Math.PI * frame / 360) ** 2 : 0;
        moons.forEach((moon, i) => at(moon,
          start[i][0] + (target[i][0] - start[i][0]) * amount,
          start[i][1] + (target[i][1] - start[i][1]) * amount));
        place(1 / 60, false);
        const current = boxes();
        visibleAndSeparated(current, width, height, languageBounds.bottom, `${width}x${height}, path ${sample}, frame ${frame}`);
        if (frame >= 180) current.forEach((box, i) => {
          const movement = Math.hypot(box.left - previous[i].left, box.top - previous[i].top);
          assert.ok(movement < Math.max(width, height) * .05,
            JSON.stringify({width,height,sample,frame,i,movement,current,previous,target}));
        });
        previous = current;
      }
      boxes().forEach((box, i) => {
        assert.ok(Math.hypot(box.left - resting[i].left, box.top - resting[i].top) < 1,
          JSON.stringify({ width, height, sample, i, box, resting: resting[i] }));
      });
    }
  }
});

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
