import {catGait} from "./cat-gait.js?v=light138";
// Measurements in mm inside the rig. +Z follows the spine from rump to nose.
export function makeCat(T, { materials, textures, coat, floor=()=>0 }) {
  const { sin, cos, abs, PI, max, min } = Math;
  const tau = 2 * PI;
  const clamp = (t) => max(0, min(1, t));
  function ramp(t) {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  }
  const root = new T.Group(),
    rig = new T.Group(),
    body = new T.Group(),
    face = new T.Group();
  root.add(rig);
  rig.scale.setScalar(0.001);
  rig.add(body);
  body.add(face);
  const ginger = coat === "ginger";
  root.name = ginger ? "garden-tabby-ginger" : "garden-tabby-silver";
  const color = (hex) => new T.Color(hex);
  const white = color(0xffffff);
  const cream = color(0xf2e9d9),
    fur = color(ginger ? 0xce925e : 0x938b7f);
  const dark = color(ginger ? 0x894223 : 0x302e2a),
    chin = color(ginger ? 0xecc79a : 0xd3caba);
  const lip = color(0x51362e),
    pupil = color(0x111516);
  const pink = color(0xb77e77);
  // A single tile of fine guard hairs, tangent to each body part.
  const grain = new Uint8Array(128 * 128 * 4);
  let seed = ginger ? 491 : 8617;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  grain.fill(255);
  for (let i = 0; i < 3800; i++) {
    const x = random() * 128,
      y = random() * 128,
      slope = random() * 0.28 - 0.14;
    const length = random() * 12 + 3,
      shade = 8 + random() * 92;
    for (let j = 0; j < length; j++) {
      const k = 4 * (((y + j) & 127) * 128 + ((x + slope * j) & 127));
      const v = 255 - shade * sin((j * PI) / length);
      grain[k] = grain[k + 1] = grain[k + 2] = v;
    }
  }
  const map = new T.DataTexture(grain, 128, 128);
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  textures.push(map);
  const coatMat = new T.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.96 });
  const wet = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.39 });
  const glints = new T.MeshBasicMaterial({ color: 0xe1ebf1 });
  // Bake continuous mackerel stripes at fur resolution, independent of the
  // mesh tessellation. The two atlas halves are the trunk and head.
  const pixels = new Uint8Array(256 * 256 * 4);
  const pelage = new Uint8ClampedArray(768 * 768 * 4);
  const markings = new T.DataTexture(pelage, 768, 768);
  markings.generateMipmaps = true;
  markings.magFilter = T.LinearFilter;
  markings.minFilter = T.LinearMipmapLinearFilter;
  markings.wrapS = T.RepeatWrapping;
  markings.needsUpdate = true;
  textures.push(markings);
  const tabby = new T.MeshStandardMaterial({ map: markings, vertexColors: true, roughness: 0.98 });
  materials.push(coatMat, wet, glints, tabby);
  function paintFur(row, surface, paint) {
    for (let i = 0; i < 256; i++) {
      const a = ((i + 0.5) / 256 - 0.25) * tau,
        u = cos(a),
        v = sin(a);
      const offset = (random() - 0.5) * 0.014;
      for (let j = 0; j < 128; j++) {
        const t = clamp(j / 127 + offset * 0.5 + 0.003 * sin(j * 0.34 + offset * 172));
        const [x, y, z] = surface(t, u, v);
        const col = paint(x, y, z, t, u, v);
        const k = 4 * ((row + j) * 256 + i),
          gain =
            grain[4 * ((j % 128) * 128 + (i % 128))] *
            (0.94 + random() * 0.136 + 0.052 * sin(i * 0.34 + 4 * sin(j * 0.084)));
        pixels[k] = min(255, col.r * gain);
        pixels[k + 1] = min(255, col.g * gain);
        pixels[k + 2] = min(255, col.b * gain);
        pixels[k + 3] = 255;
      }
    }
  }

  // Interpolate pigment once, then lay fine, overlapping fibres along
  // the spine, away from the forehead and out over the temples.
  function guardHairs() {
    for (let y = 0; y < 768; y++) {
      const b = max(0, (y - 1) / 3),
        j = min(254, b | 0),
        ty = b - j;
      for (let x = 0; x < 768; x++) {
        const a = max(0, (x - 1) / 3),
          i = min(254, a | 0),
          tx = a - i;
        const k = (j * 256 + i) * 4,
          n = (y * 768 + x) * 4;
        for (let c = 0; c < 3; c++) {
          const first = pixels[k + c] * (1 - tx) + pixels[k + c + 4] * tx;
          const second = pixels[k + c + 1024] * (1 - tx) + pixels[k + c + 1028] * tx;
          pelage[n + c] = first + (second - first) * ty;
        }
        pelage[n + 3] = 255;
      }
    }
    for (let n = 0; n < 57000; n++) {
      const x = random() * 768,
        y = random() * 768;
      const head = y >= 384;
      const length = 5 + random() * (head ? 12 : 9),
        gain = (random() - 0.45) * 0.83;
      const angle = head
        ? 0.96 * sin((x - 384) * 0.014) * (0.86 + 0.19 * sin(y * 0.07)) + 0.13 * (random() - 0.5)
        : 0.21 * cos(x * 0.019) + 0.49 * sin(x * 0.01) + 0.18 * (random() - 0.5);
      const dx = sin(angle),
        dy = cos(angle);
      for (let i = 0; i < length; i++) {
        const vy = (y + i * dy) | 0;
        if (vy >= 768 || (!head && vy >= 384)) break;
        const vx = ((x + i * dx + 768) | 0) % 768;
        const k = 4 * (vy * 768 + vx),
          t = i / length;
        const shade = 1 + gain * 4 * t * (1 - t);
        pelage[k] *= shade;
        pelage[k + 1] *= shade;
        pelage[k + 2] *= shade;
      }
    }
  }

  // Merge surfaces by moving part. Rings share vertices, including the UV
  // boundary (normals are averaged there to avoid a visible join).
  function part(parent, material = coatMat, atlasRow = 0) {
    const p = [],
      c = [],
      idx = [],
      uv = [],
      edges = [];
    function rings(count, n, point, paint, repeats = 1, length = 1) {
      const base = p.length / 3;
      for (let j = 0; j <= count; j++) {
        const t = j / count;
        for (let i = 0; i <= n; i++) {
          const a = (i / n - 0.25) * tau;
          const pos = point(t, cos(a), sin(a), j);
          const tint =
            material === tabby ? white : typeof paint === "function" ? paint(...pos, t, cos(a), sin(a)) : paint;
          p.push(...pos);
          c.push(tint.r, tint.g, tint.b);
          if (material === tabby) uv.push(i / n, (atlasRow + 0.5 + t * 127) / 256);
          else uv.push((i / n) * repeats, t * length);
          const v = base + j * (n + 1) + i;
          if (!i) edges.push([v, v + n]);
          if (i < n && j < count) idx.push(v, v + 1, v + n + 1, v + 1, v + n + 2, v + n + 1);
        }
      }
    }
    function oval(x, y, z, w, h, d, paint, slant = 0, n = 12) {
      rings(
        Math.max(6, n >> 1),
        n,
        (t, u, v) => {
          const r = sin(t * PI);
          return [x + w * r * u, y + h * r * v + slant * r * u, z - d * cos(t * PI)];
        },
        paint,
      );
    }
    function loft(profile, n, steps, paint, leg = false, repeats = 2, length = 2) {
      const end = profile.length - 1;
      const rows = [];
      for (let j = 0; j <= end * steps; j++) {
        const m = min(end - 1, Math.floor(j / steps)),
          t = j / steps - m;
        rows.push(
          profile[m].map((b, k) => {
            const a = profile[max(0, m - 1)][k],
              c = profile[m + 1][k],
              d = profile[min(end, m + 2)][k];
            return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
          }),
        );
      }
      if (material === tabby)
        paintFur(
          atlasRow,
          (t, u, v) => {
            const f = t * (rows.length - 1),
              k = min(Math.floor(f), rows.length - 2),
              w = f - k;
            const a = rows[k],
              b = rows[k + 1];
            return [
              a[0] + u * (a[3] + (b[3] - a[3]) * w),
              a[1] + (b[1] - a[1]) * w + v * (a[4] + (b[4] - a[4]) * w),
              a[2] + (b[2] - a[2]) * w,
            ];
          },
          paint,
        );
      rings(
        rows.length - 1,
        n,
        (t, u, v, j) => {
          const [x, y, z, w, h] = rows[j];
          return leg ? [x + w * u, y, z + h * v] : [x + w * u, y + h * v, z];
        },
        paint,
        repeats,
        length,
      );
    }
    function mesh(name) {
      const g = new T.BufferGeometry();
      for (const [key, data, size] of [
        ["position", p, 3],
        ["uv", uv, 2],
        ["color", c, 3],
      ])
        g.setAttribute(key, new T.Float32BufferAttribute(data, size));
      g.setIndex(idx);
      g.computeVertexNormals();
      const normals = g.attributes.normal,
        vec = new T.Vector3(),
        other = new T.Vector3();
      for (const [a, b] of edges) {
        vec.fromBufferAttribute(normals, a).add(other.fromBufferAttribute(normals, b)).normalize();
        normals.setXYZ(a, vec.x, vec.y, vec.z);
        normals.setXYZ(b, vec.x, vec.y, vec.z);
      }
      if (material === tabby) groom(g, atlasRow > 0);
      const m = new T.Mesh(g, material);
      m.name = name;
      parent.add(m);
      return m;
    }
    return { rings, oval, loft, mesh };
  }

  // Tapered, combed guard hairs share the coat atlas and the normal of
  // the skin underneath. A little lift breaks up the silhouette.
  function groom(g, head) {
    const count = head ? 4350 : 7280;
    const { position, normal, uv } = g.attributes;
    const index = [...g.index.array],
      srcLength = index.length;
    const points = [...position.array],
      normals = [...normal.array];
    const shades = [...g.attributes.color.array],
      coords = [...uv.array];
    const p = new T.Vector3(),
      n = new T.Vector3(),
      t = new T.Vector3(),
      across = new T.Vector3();
    const temp = new T.Vector3();
    for (let i = 0; i < count; i++) {
      const k = 3 * Math.floor((random() * srcLength) / 3);
      const a = index[k],
        b = index[k + 1],
        c = index[k + 2];
      const x = Math.sqrt(random()),
        y = x * random();
      const blend = (dst, attr) =>
        dst
          .fromBufferAttribute(attr, a)
          .multiplyScalar(1 - x)
          .addScaledVector(temp.fromBufferAttribute(attr, b), x - y)
          .addScaledVector(temp.fromBufferAttribute(attr, c), y);
      blend(p, position);
      blend(n, normal).normalize();
      const cheek = ramp((abs(p.x) - 27) / 28);
      if (head && p.z > 37 && p.y < 18 && p.y > -19 && !cheek) continue;
      const ruff = ramp((p.z - 95) / 72) * ramp((291 - p.y) / 60);
      const len = head ? 4.1 + 9.3 * cheek : 13 + 6 * ramp((169 - p.y) / 44) + 8 * ruff;
      if (head) t.set(p.x * 0.024, 0.8 - 1.8 * cheek, -1);
      else t.set(0.004 * p.x, -0.62 + 0.35 * n.y - ruff, -1 + 1.14 * ruff);
      t.addScaledVector(n, -t.dot(n)).normalize();
      across.crossVectors(t, n).normalize();
      t.multiplyScalar(len * (0.39 + 0.58 * random())).addScaledVector(across, len * (random() - 0.5) * 0.3);
      t.addScaledVector(n, len * (0.24 + 0.27 * random()));
      const start = points.length / 3;
      const u = uv.getX(a) * (1 - x) + uv.getX(b) * (x - y) + uv.getX(c) * y;
      const v = uv.getY(a) * (1 - x) + uv.getY(b) * (x - y) + uv.getY(c) * y;
      const gain = .73 + .71 * random(),
        w = (head ? .61 : 1.03) * (.53 + random());
      for (let j = 0; j < 3; j++) {
        temp.copy(p);
        if (j === 2) temp.add(t);
        else temp.addScaledVector(n, -0.27).addScaledVector(across, j ? w : -w);
        points.push(temp.x, temp.y, temp.z);
        normals.push(n.x, n.y, n.z);
        const bright = j === 2 ? gain * 1.39 : gain * .78;
        shades.push(bright, bright, bright);
        coords.push(u, v);
      }
      index.push(start, start + 1, start + 2);
    }
    g.setIndex(index);
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
  }

  const trunk = part(body, tabby);
  trunk.loft(
    [
      [0, 221, -202, 0, 0],
      [0, 222, -192, 32, 49],
      [0, 224, -163, 60, 74],
      [0, 222, -132, 74, 85],
      [0, 223, -89, 66, 77],
      [0, 220, -57, 61, 73],
      [0, 217, -12, 64, 79],
      [0, 216, 36, 68, 84],
      [0, 217, 84, 65, 91],
      [0, 222, 126, 64, 92],
      [0, 234, 156, 59, 89],
      [0, 251, 181, 55, 78],
      [0, 267, 202, 48, 63],
      [0, 284, 226, 38, 45],
      [0, 296, 243, 0, 0],
    ],
    36,
    3,
    (x, y, z, t, u, v) => {
      const back = v + 0.07 * sin(z * 0.12);
      // Thin broken mackerel bars on the ginger, paired saddle swirls
      // curling around a warm flank on the silver.
      const flank = Math.hypot((z - 7) * .014, (v - .06) * .94);
      const spiral = 1.61 * sin(4.3 * flank + 1.9 * v) + .86 * sin(7 * v + z * .025);
      const ridge = ramp((v - .81) * 6) * ramp((.99 - v) * 21);
      const guard = ramp((sin(.16 * z + v * 8 + sin(z*.067)) + .13) * 2.5);
      const line =
        z * (ginger ? .186 : .156) + (ginger ? .73 : 1.23) * spiral + .48 * sin(z * .065 + v * 4) + 0.58 * sin(v * 6 + z * 0.03) - 2.1 * v + (x > 0 ? 0.8 : 0);
      const breakUp = sin(z * 0.069 + v * 9) * cos(v * 6 - z * 0.093);
      const stripe =
        ramp((sin(line + 0.65 * breakUp + 0.87 * sin(z * 0.041 - v * 2)) + 0.41 * breakUp + .19 * sin(.13*z + 19*v) - 0.08) * 1.41) *
        (0.55 + 0.45 * ramp(0.62 + 0.6 * sin(z * 0.091 - v * 5))) *
        ramp((back + 0.58 + 0.26 * sin(z * 0.1)) * 2) *
        (0.58 + 0.42 * ramp((94 - abs(z)) / 50 + max(v, 0)));
      return fur
        .clone()
        .lerp(chin, ramp(0.38 - v) * 0.55)
        .lerp(dark, max(stripe * .99, .68 * ridge, ramp((back - .83) * 6) * .82))
        .lerp(chin,.28*guard*ramp((.35-v)*1.7))
        .lerp(cream, ramp((-v - .58 + .09*sin(z*.057 + x*.08)) * 2.3 + ramp((z - 106) / 80) * .56))
        .multiplyScalar(1 - .26*ramp((210-y)/72) - .31*ramp((z-164)/47)*ramp((y-207)/58));
    },
    false,
    5,
    5,
  );
  // Bend the spine and transfer weight between the moving shoulder
  // blades and the pelvis. Guard hairs move with the skin on the GPU.
  function deformation(mesh, ...motions) {
    const g = mesh.geometry,
      pos = g.attributes.position;
    g.morphTargetsRelative = true;
    g.morphAttributes.position = motions.map((motion) => {
      const dst = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) motion(dst, i * 3, pos.getX(i), pos.getY(i), pos.getZ(i));
      return new T.BufferAttribute(dst, 3);
    });
    mesh.updateMorphTargets();
    return mesh.morphTargetInfluences;
  }
  const spine = deformation(
    trunk.mesh("coat"),
    (out, i, x, y, z) => {
      const shoulder = ramp((z - 20) / 85) * ramp((210 - z) / 65);
      out[i] = 5 * shoulder;
      out[i + 1] = -x * 0.145 * shoulder * ramp((y - 158) / 70);
      out[i + 2] = x * 0.21 * shoulder;
    },
    (out, i, x, y, z) => {
      const hip = ramp((-z - 10) / 115);
      out[i] = hip * 6;
      out[i + 1] = 0.1 * x * hip;
      out[i + 2] = -x * 0.18 * hip;
    },
    (out, i, x, y, z) => {
      const rib = ramp((125 - abs(z - 42)) / 87);
      out[i] = rib * x * 0.022;
      out[i + 1] = (y - 249) * rib * 0.017;
    },
  );

  // Sculpt the mask from crown to chin. Both the cornea and the coat
  // use the same underlying profile so the eye sits inside a socket.
  const mask = part(face, tabby, 128);
  const skull = part(face);
  const profiles = [
    // width, rear and front of skull at 10 mm intervals
    [0, -12, -12],
    [33, -43, 28],
    [51, -54, 43],
    [57, -58, 49],
    [59, -60, 52],
    [61, -58, 56],
    [65, -56, 58],
    [63, -50, 61],
    [51, -36, 65],
    [36, -17, 62],
    [20, 13, 56],
    [0, 32, 32],
  ];
  function facialProfile(y, k) {
    const h = clamp((56 - y) / 110) * 11,
      i = min(10, Math.floor(h)),
      q = h - i;
    const a = profiles[max(0, i - 1)][k],
      b = profiles[i][k],
      c = profiles[i + 1][k],
      d = profiles[min(11, i + 2)][k];
    return b + 0.5 * q * (c - a + q * (2 * a - 5 * b + 4 * c - d + q * (3 * (b - c) + d - a)));
  }
  const bell = (x, y) => Math.exp(-x * x - y * y);
  function skin(x, y, v) {
    const rear = facialProfile(y, 1),
      front = facialProfile(y, 2),
      ax = abs(x);
    const z = rear + (front - rear) * (0.5 + 0.5 * v);
    if (v <= 0) return z;
    const socket = bell((ax - 23) / 15, (y - 6) / 12);
    const pad = bell((ax - 13) / 14, (y + 24) / 13);
    const cheek = bell((ax - 36) / 17, (y + 9) / 13);
    const bridge = bell(x / 12, (y + 10) / 20);
    return z + v * (6 * bridge + 14.3 * pad + 6.1 * cheek - 1.3 * socket - 2.6 * bell(x / 4, (y + 29) / 7));
  }
  function frontZ(x, y) {
    return skin(x, y, Math.sqrt(max(0, 1 - (x / facialProfile(y, 0)) ** 2)));
  }
  function skullPoint(t, u, v) {
    const y = 56 - 110 * t,
      x = facialProfile(y, 0) * u;
    return [x, y, skin(x, y, v)];
  }
  function maskPigment(x, y, z) {
    const ax = abs(x),
      r = ramp((z - 9) / 30);
    const a = ax + 0.8 * sin(0.52 * y + 0.3 * x) + 0.39 * sin(0.48 * z);
    const crown = cos(.352 * a - .079 * y + .32 * sin(y * .2) + .32 * sin(x * .38)
      + .06 * (x > 0 ? 1 : -1)*y);
    const bridge = bell((a - 4 - .27 * (y - 22)) / 2.6, (y - 25) / 11);
    const browHook = bell((a - 9 + .21*(y-25)) / 2.5,(y-22)/6);
    const blaze = bell((x + 1.4 * sin(y * .14)) / (6.4+.03*(y+6)**2), (y+9)/20);
    const brow = bell((a - 22) / 18, (y - 17) / 6);
    const orbit = bell((ax - 23) / 18, (y - 6) / 14);
    const tear = bell((ax - 12 + y * 0.27) / 2.1, (y + 3) / 10);
    const lid = bell((ax - 23) / 15, (y + 3 - 0.19 * (ax - 23)) / 3.1);
    const temple = bell((ax - 40) / 11, (y - 10 - 0.49 * (ax - 35)) / 2.5);
    const flare = bell((ax - 29) / 19, (y - 16 - 0.23 * (ax - 25)) / 4);
    const whisker = ramp((-y - 8) / 13) * ramp((34 - ax) / 15);
    const cheek = cos(.33 * y - .132 * z + .58 * sin(.23 * y) + .04 * a + .67*sin(.121*z) + .33*sin(.31*x));
    const m = max(
      ramp((crown -.05) * 1.44) * ramp((y - 19 + .14 * ax) / 18),
      bridge, .82 * browHook,
      ramp((cheek + .17 * cos(.19*x) - .1) * 1.22) * ramp((ax - 27) / 13) * ramp((16 - y) / 16),
      r * bell((a - 13 + 0.23 * y) / 3, (y - 14) / 10),
      0.83 * r * bell((y - 10 + 0.11 * (a - 34)) / 2.5, (a - 37) / 12),
      0.72 * r * bell((y + 3 - 0.21 * (a - 29)) / 2, (a - 31) / 10),
    );
    return fur
      .clone()
      .lerp(chin, r * (0.36 + 0.32 * brow))
      .lerp(cream, r * (0.71 * brow + 0.86 * lid))
      .lerp(dark, .89 * m)
      .lerp(cream, r * blaze * (ginger ? .51 : .15))
      .lerp(lip, min(0.95, 1.12 * r * orbit + .77 * tear + 0.65 * temple))
      .lerp(cream, r * (.79 * lid + .62 * flare))
      .lerp(cream, max(whisker * r, ramp((-y - 24) / 19)))
      .multiplyScalar(1 - 0.32 * r * bell(ax / 11, (y + 23) / 8) - 0.24 * ramp((-y - 36) / 13));
  }
  paintFur(128, skullPoint, maskPigment);
  guardHairs();
  mask.rings(48, 60, skullPoint, maskPigment);
  const jaw = deformation(mask.mesh("tabby mask"), (out, i, x, y, z) => {
    const hinge = ramp((z + 16) / 64) * ramp((-y - 33) / 8);
    out[i + 1] = -8.9 * hinge;
    out[i + 2] = -2.2 * hinge;
  });
  // The lips follow the same hinge as the chin. A narrow ribbon
  // between them exposes a little of the tongue during a call.
  const mouth = part(face),
    tongue = color(0xa85a56);
  const mouthLine = (x) => -34 - .45 * abs(x) + 6.6 * (x / 18) ** 2;
  mouth.rings(
    10,
    32,
    (t, u, v) => {
      const x = 12.2 * u * (1 - t),
        y = mouthLine(x);
      return [x, y, frontZ(x, y) + 0.72];
    },
    (x, y, z, t, u, v) =>
      lip.clone().lerp(tongue, ramp((-v * (1 - t) - 0.06) * 2.26) * ramp((11 - abs(x)) / 6)),
  );
  const vocalMouth = mouth.mesh("mouth");
  const mouthPosition = deformation(vocalMouth, (out, i, x, y, z) => {
    const j = i / 3,
      r = 1 - Math.floor(j / 33) / 10;
    const spread = r * sin(((j % 33) / 32 - 0.25) * tau);
    const half = Math.sqrt(max(0, 1 - (x / 12.2) ** 2));
    const fraction = half > 0 ? (0.5 * (half - spread)) / half : 0;
    const target = y + 0.34 - fraction * half * (9.15 + (y + 35.8) * 1.18);
    // Locate the matching point of the displaced chin under the lower lip.
    let a = -50,
      b = -30;
    for (let j = 0; j < 8; j++) {
      const low = (a + b) * 0.5;
      if (low - 8.9 * ramp((-low - 33) / 8) < target) a = low;
      else b = low;
    }
    out[i + 1] = target - y;
    out[i + 2] = frontZ(x, a) + 1.36 - 2.12 * ramp((-a - 33) / 8) - z;
  });

  const detail = part(face, wet),
    ears = [];
  const eyes = new T.Group();
  face.add(eyes);
  eyes.position.y = 6;
  const iris = part(eyes, wet),
    light = part(eyes, glints),
    lids = part(eyes);
  for (const s of [-1, 1]) {
    const ear = part(face);
    ear.rings(
      18,
      24,
      (t, u, v) => {
        const w = (1 - t) ** .61;
        const curl = max(0, -v);
        return [
          s * (16 * t + 5 * sin(t * PI)) + u * 28 * w,
          64 * t + u * s * 4 * w,
          -4 * t + 8 * sin(t * PI) - 22 * v * w - 16 * w * curl ** 5 - 11 * s * u * w,
        ];
      },
      (x, y, z, t, u, v) => {
        const lining = ramp((-v - 0.6) * 5) * ramp((t - 0.11) * 8) * ramp((0.98 - t) * 8);
        const shell = fur
          .clone()
          .lerp(dark, ramp(t) * 0.7)
          .lerp(cream, ramp((-v - 0.22) * 4) * 0.57);
        return shell.lerp(pink.clone().lerp(lip, (1 - t) * .94).lerp(chin,.15*ramp((t-.63)*6)), lining);
      },
    );
    for (let i = 0; i < 53; i++) {
      const a = 0.24 + 0.48 * random(),
        w = (1 - a) ** 0.68;
      const x = s * (16 * a + 5 * sin(a * PI)) + (i % 2 ? 1 : -1) * 19 * w;
      const z = -4 * a + 8 * sin(a * PI) + 12 * w - 11 * s * (i % 2 ? 1 : -1) * w;
      const length = 5 + random() * 11;
      ear.rings(
        3,
        3,
        (t, u, v) => [
          x + t * (i % 2 ? -1 : 1) * length + u * 0.36 * (1 - t),
          a * 64 + t * length * (0.46 + 0.35 * sin(i * 38)),
          z + 4 * t + v * 0.36 * (1 - t),
        ],
        chin,
      );
    }
    const pinna = ear.mesh("ear");
    pinna.position.set(32 * s, 19, -12);
    ears.push(pinna);

    // Almond shaped eyelids, radial flecks in the iris and a dark limbus.
    const green = color(ginger ? 0x84af8c : 0xb98d41),
      amber = color(ginger ? 0xc7bd72 : 0xdbc17d);
    const rim = color(0x2e231d),
      sky = color(0x929fab);
    iris.rings(
      19,
      64,
      (t, u, v) => {
        const r = 1 - t,
          x = 23 * s + 11.1 * u * r;
        const y = (v > 0 ? 7.5 : 8.4) * v * r * (1 - .38 * (u * r) ** 2) + 1.92 * s * u * r;
        return [x, y, frontZ(x, 6 + y) + 0.96 + 4.48 * (1 - r * r)];
      },
      (x, y, z, t, u, v) => {
        const r = 1 - t;
        const streak = .5 + .34 * sin(71 * u + 23 * v) + .15 * sin(24 * v + 9 * r);
        const stone = green.clone().lerp(amber, streak * ramp((0.89 - r) * 2.8));
        stone.multiplyScalar(.79 + .67 * streak - .60 * ramp((y + 2) / 10.5));
        const slit = ramp((1.05 - Math.hypot((x - 22.3 * s) / (ginger ? 3.8 : 4.1), y / 8.1)) * 5);
        const reflection = ramp((y - 1.23 - 0.62 * sin(x * 0.68)) / 2.1) * ramp((0.93 - r) * 4.2);
        return stone
          .lerp(pupil, max(ramp((r - .71) * 4.3), slit))
          .lerp(sky, 0.29 * reflection)
          .lerp(rim, ramp((r - 0.93) * 15));
      },
    );
    // A ridge folds down from the brow, with a pale lower rim.
    lids.rings(
      4,
      40,
      (t, u, v) => {
        const r = 1.085 - 0.158 * t,
          x = 23 * s + 11.1 * u * r;
        const y = 6 + (v > 0 ? 7.5 : 8.4) * v * r * (1 - .38 * u * u) + 1.92 * s * u * r;
        return [x, y - 6, frontZ(x, y) - 0.35 + 1.61 * sin(t * 2.23)];
      },
      (x, y, z, t, u, v) => {
        const tint = v > 0 ? dark.clone().lerp(lip, 0.78) : cream.clone().lerp(fur, 0.69);
        return tint.lerp(lip, ramp((t - 0.24) * 1.38));
      },
    );
    for (const [dx, y, r] of [
      [-2.75, 3.05, 1.31],
      [0.4, 3.2, 0.51],
    ]) {
      const x = 23 * s + dx;
      light.oval(x, y, frontZ(x, y + 6) + 4.86, r, 0.8 * r, 0.5, cream, 0, 8);
    }
    for (let i = 0; i < 12; i++) {
      const x = s * (10 + (i % 3) * 5 + random() * 3),
        y = -21 - i * 0.94 + random() * 1.6;
      const length = 35 + random() * 42;
      skull.oval(x, y, frontZ(x, y), .45, .42, .46, dark, 0, 6);
      skull.rings(
        6,
        4,
        (t, u, v) => [
          x + s * t * length,
          y - (i - 5) * 3.36 * t - 15 * t * t + u * .42 * (1 - t),
          frontZ(x, y) + 10 * t - (20 + i * 1.9) * t * t + v * .42 * (1 - t) * s,
        ],
        cream,
      );
    }
    for (let i = 0; i < 4; i++) {
      const x = s * (26 + i * 3),
        y = 20 + i;
      skull.rings(
        6,
        4,
        (t, u, v) => [
          x + s * t * (24 + i * 3) + u * 0.26 * (1 - t),
          y + 30 * t - 11 * t * t,
          frontZ(x, y) + 21 * t - 8 * t * t + v * 0.26 * (1 - t),
        ],
        chin,
      );
    }
    skull.rings(
      14,
      6,
      (t, u, v) => {
        const x = s * 18 * t,
          y = mouthLine(x);
        return [x, y + u * 0.34 * (1 - t), frontZ(x, y) + 0.22 + v * s * 0.56 * (1 - t)];
      },
      lip,
    );
  }
  detail.loft(
    [
      [0, -13, 72, 0, 0],
      [0, -14, 72, 9.1, 4.7],
      [0, -17, 73, 9, 5.4],
      [0, -20, 73, 5.6, 4.5],
      [0, -23, 73, 2.1, 3.2],
      [0, -23.6, 73, 0, 0],
    ],
    20,
    3,
    (x, y) => pink.clone().lerp(lip, 0.52 * ramp((-y - 16) / 6)),
    true,
  );
  for (const s of [-1, 1]) detail.oval(s * 5.4, -17.8, 77.28, 1.93, .86, .88, lip, s * .66, 12);
  detail.rings(
    10,
    6,
    (t, u, v) => {
      const y = -22 - 12.4 * t;
      return [u * .36, y, frontZ(0, y) + .21 + v * .47];
    },
    lip,
  );
  lids.mesh("eyelids");
  skull.mesh("mask");
  detail.mesh("nose");
  iris.mesh("eyes");
  light.mesh("catchlight");

  // Weight each vertex to the paw, elbow / hock and shoulder. The full foot
  // stays flat through stance and the back knee flexes forward on recovery.
  const legs = [],
    paws = [], gait = catGait(root);
  for (const fore of [true, false])
    for (const side of [-1, 1]) {
      const leg = part(rig);
      leg.loft(
        fore
          ? [
              [0, 254, -12, 0, 0],
              [0, 235, -9, 11, 18],
              [0, 210, -9, 17, 32],
              [0, 182, -11, 25, 34],
              [0, 143, -16, 22, 26],
              [0, 109, -9, 17, 20],
              [0, 60, -1, 15, 16],
              [0, 31, 2, 14, 15],
              [0, 15, 7, 13, 15],
              [0, 8, 8, 0, 0],
            ]
          : [
              [0, 256, 0, 0, 0],
              [0, 227, 0, 17, 34],
              [0, 203, 4, 26, 50],
              [0, 164, 12, 28, 45],
              [0, 136, 17, 26, 37],
              [0, 109, -2, 21, 33],
              [0, 80, -22, 16, 21],
              [0, 61, -17, 13, 16],
              [0, 32, -5, 13, 15],
              [0, 14, 3, 12, 15],
              [0, 8, 5, 0, 0],
            ],
        18,
        3,
        (x, y, z) => {
          const stripe = ramp(
            (cos(y * 0.184 + z * 0.054 + sin(x * 0.13) * 0.38 - max(0, y - 130) * 0.063) - 0.16) * 1.5,
          );
          return fur
            .clone()
            .lerp(dark, stripe * ramp((y - 45) / 42) * (.86 - .33 * ramp((y - 107) / 84)))
            .lerp(
              cream,
              ramp(((ginger ? 53 : 44) - y + z * 0.29 + side * 5 + sin(x * .21 - z * .1) * 6) / 22),
            )
            .multiplyScalar(1 - .26*ramp((170-y)/30)*ramp((y-68)/59) - .26*ramp((8-y)/9));
        },
        true,
        2,
        4,
      );
      const pawCoat = (x,y,z) => cream.clone().lerp(chin, .17 + .14*sin(z*.33))
        .multiplyScalar(.46+.54*ramp(y/13));
      leg.oval(0, 13.2, 13, 17.6, 13.5, 25, pawCoat, 0, 16);
      for (let j = -1.5; j <= 1.5; j++) {
        leg.oval(j*8.25, 9, 32 - abs(j)*3.9, 6.8, 9.2, 12, pawCoat, 0, 10);
      }
      const m = leg.mesh(fore ? "front paw" : "hind paw");
      m.position.set(side * (fore ? 33 : 39), 0, fore ? 128 : -136);
      const g = m.geometry,
        attr = g.attributes.position,
        raw = attr.array.slice();
      attr.setUsage(T.DynamicDrawUsage);
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 145, 0), 224);
      // Weights along the leg for the paw, hock, knee and shoulder.
      // Keep the sole rigid. Blend near joints to avoid a crease in the fur.
      const knee=fore?143:136,top=fore?235:227,ankle=fore?32:80;
      const weights = new Float32Array(raw.length);
      const blend=t=>.57*clamp(t)+.43*ramp(t);
      for (let i = 1; i < raw.length; i += 3) {
        const y = raw[i];
        weights[i-1]=fore?0:1-blend((y-29)/(ankle-29));
        weights[i]=1-blend((y-ankle)/(knee-ankle));
        weights[i+1]=blend((y-knee)/(top-knee));
      }
      const paw = new T.Vector3();
      paws.push(paw);
      const foot=gait.feet[legs.length];
      legs.push((bob, lean) => {
        const {rise,reach,tip:tilt,sideShift:shift,yaw}=foot;
        const c=cos(yaw),s=sin(yaw);
        const balance=(fore ? spine[0]*6 : spine[1]*7)+lean;
        // The elbow folds backwards, while the hind hock retracts and
        // the stifle passes forward. Roll the toes only in the air.
        const flex=min(1,foot.lift/.043);
        const roll=fore ? spine[0]*side : spine[1]*side;
        // A sliding scapula extends the foreleg. The hind metatarsus
        // rolls forward under load and folds back as the toes lift.
        const shoulderZ=(fore?-9:0)+(fore?.31:.19)*reach-5*roll;
        const shoulderY=top+bob-4*roll-(fore?11:8)*ramp((abs(reach)-43)/100);
        const hockZ=fore?reach+2:reach*.82-22-14*flex;
        const hockY=fore?ankle+rise:16+rise+Math.sqrt(max(22**2,68**2-(reach+1-hockZ)**2));
        // Two-link solve in the sagittal plane, opposite bending direction
        // for elbow and stifle. Allow a soft extension at maximum reach.
        const dz=hockZ-shoulderZ,dy=shoulderY-hockY;
        const length=Math.max(1,Math.hypot(dz,dy));
        const upper=fore?94:93,lower=fore?112:69;
        const along=(length*length+upper*upper-lower*lower)/(2*length*length);
        const bend2=upper*upper-(along*length)**2;
        const bend=(fore?-1:1)*Math.sqrt(.5*(bend2+Math.hypot(bend2,190)))/length;
        const kneeZ=shoulderZ+along*dz+bend*dy-(fore?-16:17);
        const kneeY=shoulderY-along*dy+bend*dz-knee;
        paw.set(m.position.x+shift,foot.lift*1000,m.position.z+reach+15).multiplyScalar(.001);
        for (let i = 1; i < raw.length; i += 3) {
          const pad=weights[i-1],hock=weights[i]-pad,blade=weights[i+1],joint=1-weights[i]-blade;
          const y=raw[i],toe=ramp((61-y)/30);
          const tx=raw[i-1],tz=raw[i+1]-15;
          // Rotate the sole about its centre, not the hip, so a planted
          // foot never turns with the torso on a tight bend.
          const twistX=tx*(c-1)+s*tz;
          const twistZ=tz*(c-1)-s*tx;
          const lateral=pad+hock*(fore?1:.84)+joint*.51+blade*.09;
          attr.array[i-1]=tx+balance*(1-lateral)+shift*lateral+toe*twistX;
          attr.array[i]=y+rise*pad+(hockY-ankle)*hock+kneeY*joint+(shoulderY-top)*blade-tilt*tz*toe;
          attr.array[i+1]=raw[i+1]+reach*pad+(hockZ-(fore?2:-22))*hock+kneeZ*joint
            +(shoulderZ+(fore?9:0))*blade+toe*(twistZ+tilt*(y-19));
        }
        attr.needsUpdate = true;
        g.computeVertexNormals();
      });
    }

  // A hooked tail with gradually tapering dark rings. Its path follows the
  // rump, while the free end sweeps with a phase lag.
  const tailPart = part(body);
  const segments = 48,
    sides = 10;
  tailPart.rings(
    segments,
    sides,
    (t, u, v) => {
      const tuft = .64*sin(94*t + 8*u) + .42*sin(66*t - 7*v);
      const r = (20 - 5.4*t + tuft) * Math.sqrt(clamp((1 - t) * 16));
      return [u * r, v * r, -t * 393];
    },
    (x, y, z, t, u, v) => {
      const band = sin(43 * t + 1.52 * sin(21 * t) + 0.61 * u + 0.47 * v + 0.61 * sin(16 * t + 1.6 * u));
      return fur
        .clone()
        .lerp(chin, 0.28 * ramp(v))
        .lerp(dark, max(0.26 + 0.53 * ramp((band - 0.19) * 1.42), ramp((t - 0.89) * 15)));
    },
    2, 5,
  );
  const tail = tailPart.mesh("tail");
  tail.position.set(0, 264, -169);
  const geometry = tail.geometry,
    pos = geometry.attributes.position,
    original = pos.array.slice();
  pos.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 430);
  function wag(time, walking, attention, greeting) {
    let x = 0,
      y = 0,
      z = 0;
    const curl = .6 + .25 * sin(.55 * time) + .3 * attention - .38 * walking;
    tail.position.x = spine[1] * 6;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      let pitch =
        0.26 +
        curl * 0.63 +
        ramp(t * 3.7) * (0.88 * curl - 0.76) +
        0.17 * sin(time * 1.55 - t * 4.6) +
        ramp((t - 0.55) * 2.22) * (1.36 + 0.36 * sin(time * 1.1));
      let yaw =
        t * (.52 * sin(time * 1.05 - t * 2.55) + 0.27 * sin(time * 2.52 - t * 5)) +
        0.09 * sin(time * 1.33 - t * 0.7)
        + .42 * ramp((t-.66)/.34) * ramp(1-abs(time%6.4-2.8)/.81) * sin(time*9.21 - 3*t);
      // An upright greeting with a loose, slightly quivering hook at the tip.
      const tip = ramp((t - .72) / .28);
      pitch += greeting * (1.17 + .38 * ramp(t * 3.5) + .074 * sin(time * 2.1 - t * 4)
        + tip * (1.21 + .16 * sin(time * 3.8)) - pitch);
      yaw += greeting * (.17 * sin(time * 1.53 - t * 2.36)
        + tip * (.39 * sin(time * 2.51) + .07 * sin(time * 12.6)) - yaw);
      const a = cos(pitch),
        b = sin(pitch),
        c = cos(yaw),
        d = sin(yaw);
      if (i) {
        x += (393 / segments) * d;
        y += (393 / segments) * b * c;
        z -= (393 / segments) * a * c;
      }
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j,
          u = original[k * 3],
          v = original[k * 3 + 1];
        pos.setXYZ(k, x + u * c, y - b * u * d - a * v, z + a * u * d - b * v);
      }
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  function pose(time, distance, speed, interest, still, lookUp = 0, vocal = 0, affection = 0) {
    const t = still ? 0 : time;
    const {walking,trot,phase}=gait.step(time,still,floor);
    const step=phase*tau;
    const bob=gait.bob+.85*sin(2.7*t);
    const attention = clamp(abs(interest) + abs(lookUp) * 2);
    const voice = still ? 0 : clamp(vocal);
    const greeting = still ? 0 : clamp(affection);
    const beat = (t + (ginger ? .46 : 2.8) + .23 * sin(t * .67)) % 5.8;
    const settle = greeting * (1 - .70 * walking);
    // Close the eyes as the cheek presses toward the visitor. Roll the
    // shoulder after the head, then release and re-establish eye contact.
    const rub = settle * ramp(1 - abs(beat - 2.26) / 1.24);
    const shoulder = settle * ramp(1 - abs(beat - 2.61) / 1.32);
    const side = Math.tanh(interest * 3.6 + .56 * sin(.74 * t));
    const lean = side * shoulder * 21;
    spine[0]=gait.front*.86;
    spine[1]=gait.back*.80;
    spine[2] = sin(t * 2.8);
    jaw[0] = voice;
    vocalMouth.visible = voice > 0.016;
    mouthPosition[0] = voice;
    body.position.set(lean*.55+1.6*(spine[0]+spine[1]),bob,0);
    body.rotation.x=.012*(spine[1]-spine[0]);
    body.rotation.z = .016 * sin(t * 1.2) + .011 * spine[0] - lean * .002;
    face.position.set(
      3 * walking * sin(step) + side * (rub * 26 + 7 * settle),
      309 - 13 * walking - bob * 0.68 + 3.2 * sin(t * 1.83) + attention * 5 + 7 * settle - 19 * shoulder,
      214 + walking * 8 + rub * 16 - shoulder * 8,
    );
    // Brief paired sniffs while the cat is standing beside a visitor.
    const sniff = (t + (ginger ? 1.7 : 4.1)) % 7.14;
    const snuffle = attention * (1 - walking) * ramp(1 - abs(sniff - 1) / .65) * sin(17 * sniff);
    face.position.z += snuffle * 3.4;
    face.rotation.set(
      -0.014 + 0.051 * sin(t * 1.88) + 0.086 * walking - lookUp * (.98 + .23 * settle) - voice * .068 + .29 * shoulder + .055 * snuffle,
      interest * (.83 + .16 * settle) + .12 * sin(t * 1.03) * (1 - attention * 0.75) - .42 * side * rub,
      .029 * sin(t * 1.54) - .061 * interest + .064 * ramp(1-abs((t%11)-6.9)/.91) - side * (.39 * rub + .092 * settle),
      "YXZ",
    );
    for (const [i, ear] of ears.entries()) {
      const delay = ginger ? 0.4 : 1.9;
      const twitch = ramp(1 - abs(((t + delay + i * 2.35) % 5.56) - 0.21) / 0.21);
      const side = i * 2 - 1;
      ear.rotation.y = 0.088 * side + 0.06 * sin(t * 1.4 + i) - interest * 0.36 + 0.61 * side * twitch;
      ear.rotation.x = -0.055 + 0.064 * sin(t * 2.1 + i) + lookUp * 0.35 - 0.18 * twitch;
      ear.rotation.z = -side * (0.097 + 0.048 * sin(t * 1.16 + i) + 0.23 * twitch + .16 * rub);
    }
    const blink = (t + (ginger ? 1 : 2) + .31 * sin(.91 * t)) % 5.19;
    const squint = ramp(1 - abs(blink - 3.42) / .68);
    const lid = ramp(1 - abs(blink - .19) / (blink < .19 ? .12 : .21));
    const slowBlink = settle * ramp(1 - abs(beat - 2.24) / (beat < 2.24 ? .81 : 1.13));
    eyes.scale.y = (1 - .94 * max(lid, slowBlink)) * (1 - .16 * squint - .076 * voice - .10 * settle);
    for (const animate of legs) animate(bob,lean);
    wag(t, walking, attention, greeting);
  }
  pose(0, 0, 0, 0, true);
  return {root,pose,paws,gait};
}
