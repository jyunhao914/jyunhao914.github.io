// Run with a local or published gallery base URL and chromium or webkit.
// Sample the actual animated meshes in the rig's local millimetres.
import assert from "node:assert/strict";
import {chromium, devices, webkit} from "playwright";

const [base, engine = "chromium"] = process.argv.slice(2);
const phone = engine === "webkit";
const browser = phone ? await webkit.launch() : await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage(phone ? devices["iPhone 13"] : {});
  await page.route(base + "coat-test", route => route.fulfill({contentType:"text/html", body:"<body></body>"}));
  await page.goto(base + "coat-test");
  const results = await page.evaluate(async base => {
    const T = await import(base + "vendor/three.module.js");
    const {makeCat} = await import(base + "garden-cat.js");
    const {animalFinish} = await import(base + "fauna-finish.js");
    const textures = [], materials = [], results = [];
    const bake = animalFinish(T, textures);
    const triangle = new T.Triangle(), centre = new T.Vector3(), p = new T.Vector3(), q = new T.Vector3();
    for (const coat of ["ginger", "silver"]) {
      const {root, pose} = makeCat(T, {materials, textures, coat});
      bake.sculpt(root);
      const skin = [], moving = [], tail = root.getObjectByName("tail");
      root.traverse(o => {
        if (o.isMesh && !o.userData.overcoat) skin.push(o);
        if (o === tail || o.name.endsWith(" paw")) moving.push(o);
      });
      // An altered vertex count can silently skip one part of the Blender bake.
      const missing = () => skin.filter(o => !o.userData.blenderSurface);
      for (let n = 0; n < 100 && missing().length; n++)
        await new Promise(resolve => setTimeout(resolve, 50));
      if (missing().length) throw Error(coat + " missing bake on " + missing().map(o => o.name).join(", "));
      const layer = root.getObjectByName("tabby guard hairs");
      const hairs = layer.geometry.attributes.position;
      const {uv, normal} = tail.geometry.attributes;
      let width = 1;
      while (width < uv.count && uv.getY(width) === uv.getY(0)) width++;
      if (width >= uv.count || uv.count % width !== 0) throw Error("Missing tail rings");
      let seam = 0, distance = 0, samples = 0;
      const transforms = moving.map(() => new T.Matrix4());
      for (let n = 1; n <= 90; n++) {
        const t = n / 30;
        root.position.set(.35 * Math.sin(t), 0, .55 * t);
        root.rotation.y = .58 * Math.cos(t);
        pose(t, .55 * t, .55, .35, false, .2, 0, t / 3);
        if (n % 9) continue;
        root.updateMatrixWorld(true);
        moving.forEach((mesh, i) => transforms[i].copy(mesh.matrixWorld).invert().multiply(layer.matrixWorld));
        for (let i = 0; i < normal.count; i += width) {
          p.fromBufferAttribute(normal, i);
          q.fromBufferAttribute(normal, i + width - 1);
          seam = Math.max(seam, p.distanceTo(q));
        }
        // The midpoint of each hair's base is embedded 0.18 mm in the
        // skin. Find its nearest deformed triangle without reading rig weights.
        for (let k = 0; k < hairs.count; k += 3 * 269) {
          centre.fromBufferAttribute(hairs, k).lerp(q.fromBufferAttribute(hairs, k + 1), .5);
          let nearest = Infinity;
          moving.forEach((mesh, i) => {
            p.copy(centre).applyMatrix4(transforms[i]);
            const {index, attributes} = mesh.geometry;
            for (let j = 0; j < index.count; j += 3) {
              triangle.setFromAttributeAndIndices(attributes.position, index.getX(j), index.getX(j+1), index.getX(j+2));
              nearest = Math.min(nearest, triangle.closestPointToPoint(p, q).distanceToSquared(p));
            }
          });
          distance = Math.max(distance, Math.sqrt(nearest));
          samples++;
        }
      }
      results.push({coat, baked:skin.length, samples, maxRootDistanceMM:distance, maxSeamError:seam});
    }
    return results;
  }, base);
  for (const row of results) {
    console.log(engine, row);
    assert(row.baked > 0 && row.samples > 0);
    assert(row.maxRootDistanceMM < .20 && row.maxSeamError < .00001);
  }
} finally {
  await browser.close();
}
