// Measurements in mm inside the rig. +Z follows the spine from rump to nose.
export function makeCat(T, { materials, textures, coat }) {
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
  const cream = color(0xfff7e8),
    fur = color(ginger ? 0xd98b49 : 0x9a9895);
  const dark = color(ginger ? 0x934118 : 0x302d2b),
    chin = color(ginger ? 0xffd690 : 0xdad8cb);
  const lip = color(0x3a211e),
    pupil = color(0x131815);
  const pink = color(0xd18478);
  // A single tile of fine guard hairs, tangent to each body part.
  const grain = new Uint8Array(128 * 128 * 4);
  let seed = 491;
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
      shade = 10 + random() * 58;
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
  const wet = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43 });
  const glints = new T.MeshBasicMaterial({ color: 0xfffbee });
  // Bake continuous mackerel stripes at fur resolution, independent of the
  // mesh tessellation. The two atlas halves are the trunk and head.
  const pixels = new Uint8Array(256 * 256 * 4);
  const markings = new T.DataTexture(pixels, 256, 256);
  markings.generateMipmaps = true;
  markings.magFilter = T.LinearFilter;
  markings.minFilter = T.LinearMipmapLinearFilter;
  markings.wrapS = T.RepeatWrapping;
  markings.needsUpdate = true;
  textures.push(markings);
  const tabby = new T.MeshStandardMaterial({ map: markings, roughness: 0.96 });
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
          gain = grain[4 * ((j % 128) * 128 + (i % 128))] * (0.95 + random() * 0.1);
        pixels[k] = min(255, col.r * gain);
        pixels[k + 1] = min(255, col.g * gain);
        pixels[k + 2] = min(255, col.b * gain);
        pixels[k + 3] = 255;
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
          const tint = typeof paint === "function" ? paint(...pos, t, cos(a), sin(a)) : paint;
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
      const m = new T.Mesh(g, material);
      m.name = name;
      parent.add(m);
      return m;
    }
    return { rings, oval, loft, mesh };
  }

  const trunk = part(body, tabby);
  trunk.loft(
    [
      [0, 221, -205, 0, 0],
      [0, 223, -195, 37, 45],
      [0, 224, -169, 64, 68],
      [0, 224, -133, 74, 78],
      [0, 218, -80, 70, 76],
      [0, 214, -27, 67, 78],
      [0, 218, 30, 70, 73],
      [0, 225, 90, 67, 72],
      [0, 232, 133, 63, 69],
      [0, 248, 164, 58, 73],
      [0, 263, 187, 52, 68],
      [0, 282, 209, 44, 55],
      [0, 292, 237, 0, 0],
    ],
    32,
    3,
    (x, y, z, t, u, v) => {
      const back = v + 0.07 * sin(z * 0.12);
      const line =
        z * 0.17 + 0.77 * sin(z * 0.065 + v * 4) + 0.58 * sin(v * 6 + z * 0.03) - 2.1 * v + (x > 0 ? 0.8 : 0);
      const breakUp = sin(z * 0.069 + v * 9) * cos(v * 6 - z * 0.093);
      const stripe =
        ramp((sin(line + 0.65 * breakUp + 0.87 * sin(z * 0.041 - v * 2)) + 0.41 * breakUp - 0.05) * 1.1) *
        (0.55 + 0.45 * ramp(0.62 + 0.6 * sin(z * 0.091 - v * 5))) *
        ramp((back + 0.58 + 0.26 * sin(z * 0.1)) * 2) *
        (0.58 + 0.42 * ramp((94 - abs(z)) / 50 + max(v, 0)));
      return fur
        .clone()
        .lerp(chin, ramp(0.38 - v) * 0.73)
        .lerp(dark, max(stripe * 0.84, ramp((back - 0.51) * 2) * 0.72))
        .lerp(cream, ramp((-v - 0.48) * 2.1 + ramp((z - 117) / 63) * 0.63));
    },
    false,
    5,
    5,
  );
  trunk.mesh("coat");

  // The skull broadens behind the eyes and narrows at the whisker pads.
  const mask = part(face, tabby, 128);
  const skull = part(face);
  mask.loft(
    [
      [0, 0, -59, 0, 0],
      [0, 0, -47, 42, 38],
      [0, 0, -25, 60, 51],
      [0, -1, -3, 65, 56],
      [0, -2, 19, 61, 54],
      [0, -4, 38, 52, 46],
      [0, -7, 50, 39, 37],
      [0, -13, 58, 26, 28],
      [0, -19, 66, 0, 0],
    ],
    36,
    3,
    (x, y, z, t, u, v) => {
      const stripe =
        y > 12
          ? cos(
              0.29 * abs(x) -
                0.095 * y +
                0.39 * sin(0.18 * y) +
                0.3 * sin(0.16 * x + 0.23 * y) +
                0.53 * sin(0.16 * abs(x) + 0.09 * y),
            )
          : cos(0.36 * y - 0.19 * z);
      const strength = y > 12 ? ramp((y - 10) / 20) : ramp((abs(x) - 31) / 17) * ramp((5 - y) / 14);
      const blaze = ramp((z - 36) / 23) * ramp((14 - y) / 24) * ramp((18 - abs(x)) / 12);
      return fur
        .clone()
        .lerp(chin, ramp((z - 25) / 26) * 0.62 + blaze * 0.26)
        .lerp(cream, ramp(1 - Math.hypot((abs(x) - 27) / 17, (y - 11) / 15)) * 0.92)
        .lerp(dark, ramp((stripe - 0.12) * 1.8) * strength)
        .lerp(cream, ramp((-y - 15) / 22) * ramp((z + 2) / 43));
    },
    false,
    4,
    2,
  );
  mask.mesh("tabby mask");
  skull.oval(0, -34, 53, 21, 14, 18, cream, 0, 20);
  skull.oval(0, -14, 50, 13, 24, 23, (x, y) => chin.clone().lerp(fur, 0.4 * ramp((y + 13) / 20)), 0, 20);
  const detail = part(face, wet),
    eyes = new T.Group();
  face.add(eyes);
  eyes.position.y = 3;
  const iris = part(eyes, wet),
    light = part(eyes, glints);
  for (const s of [-1, 1]) {
    // Inclined pinnae. The inner fold is inset from the rolled outer edge.
    skull.rings(
      12,
      24,
      (t, u, v) => {
        const w = (1 - t) ** 0.74;
        return [
          s * (29 + 22 * t) + u * 26 * w,
          14 + t * 77,
          4 - 13 * t - 19 * v * w + 13 * w * max(0, -v) ** 7 * v - s * u * 10 * w,
        ];
      },
      (x, y, z, t, u, v) =>
        v < -0.63 && t > 0.24 && t < 0.87 ? pink.clone().lerp(lip, (1 - t) * 0.5) : fur.clone().lerp(dark, t * 0.74),
    );
    skull.oval(
      13 * s,
      -25,
      58,
      20,
      14,
      17,
      (x, y, z) => cream.clone().lerp(chin, 0.53 * ramp((abs(x) - 15) / 16)),
      s * 1.2,
      20,
    );
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        const x = 12 + 4.7 * i + j * 1.2,
          y = -21 - j * 3.5;
        skull.oval(
          s * x,
          y,
          58 + 17 * Math.sqrt(1 - ((x - 13) / 20) ** 2 - ((y + 25 - (x - 13) * 0.06) / 14) ** 2),
          0.62,
          0.51,
          0.6,
          dark,
          0,
          6,
        );
      }
    // Forward-facing eyes with dark lash line, green-gold limbus and catch light.
    iris.rings(
      12,
      32,
      (t, u, v) => {
        const r = 1 - t;
        return [
          24 * s + u * 13 * r,
          v * 10 * r * (1 - 0.26 * abs(u * r)) + s * u * r * 2.3,
          56.9 - 6.6 * u * r * s + 4.3 * (1 - r * r) - v * r * 1.4,
        ];
      },
      (x, y, z, t, u, v) => {
        const r = 1 - t;
        const base = color(ginger ? 0xbfc26c : 0xd0b462).lerp(pupil, 0.82 * ramp((y + 4) / 12));
        return base.lerp(pupil, max(ramp((r - 0.7) * 6), ramp((0.42 - Math.hypot((x - 23 * s) / 13, y / 23)) * 10)));
      },
    );
    light.oval(24 * s - 2.8, 3, 60.9 + 1.4 * s, 1.3, 1.3, 0.75, cream, 0, 8);
    for (let i = 0; i < 6; i++) {
      skull.rings(
        5,
        4,
        (t, u, v) => [
          s * (18 + t * (51 + (i % 3) * 6)),
          -23 - i * 0.9 + (i - 2) * 5 * t - 11 * t * t + u * 0.42 * (1 - t),
          72 + 14 * t - 22 * t * t + v * 0.42 * (1 - t) * s,
        ],
        cream,
      );
    }
    skull.oval(s * 5, -36, 70, 6, 0.85, 1.3, lip, s, 10);
  }
  detail.loft(
    [
      [0, -12, 74, 0.1, 0.1],
      [0, -14, 75, 9, 4],
      [0, -18, 76, 7, 5],
      [0, -22, 76, 3, 3],
      [0, -23, 76, 0, 0],
    ],
    14,
    2,
    pink,
    true,
  );
  for (const s of [-1, 1]) detail.oval(s * 5, -17, 79.4, 2.3, 1.15, 1, lip, s * 0.8, 8);
  detail.oval(0, -27, 72, 0.95, 9, 1.5, lip);
  skull.mesh("mask");
  detail.mesh("nose");
  iris.mesh("eyes");
  light.mesh("catchlight");

  // Weight each vertex to the paw, elbow / hock and shoulder. The full foot
  // stays flat through stance and the back knee flexes forward on recovery.
  const legs = [],
    paws = [];
  for (const fore of [true, false])
    for (const side of [-1, 1]) {
      const leg = part(rig);
      leg.loft(
        fore
          ? [
              [0, 287, -12, 0, 0],
              [0, 268, -9, 23, 30],
              [0, 230, -9, 32, 45],
              [0, 182, -11, 26, 36],
              [0, 148, -18, 20, 23],
              [0, 109, -10, 16, 19],
              [0, 60, 1, 15, 16],
              [0, 31, 2, 14, 15],
              [0, 15, 7, 13, 15],
              [0, 8, 8, 0, 0],
            ]
          : [
              [0, 284, 0, 0, 0],
              [0, 262, 0, 24, 43],
              [0, 210, 4, 34, 57],
              [0, 164, 17, 31, 53],
              [0, 136, 19, 28, 40],
              [0, 109, -4, 22, 34],
              [0, 80, -20, 17, 22],
              [0, 61, -17, 13, 16],
              [0, 32, -5, 13, 15],
              [0, 14, 3, 12, 15],
              [0, 8, 5, 0, 0],
            ],
        18,
        3,
        (x, y, z) => {
          const stripe = ramp(
            (cos(y * 0.172 + z * 0.035 + sin(x * 0.13) * 0.38 - max(0, y - 130) * 0.063) - 0.16) * 1.5,
          );
          return fur
            .clone()
            .lerp(dark, stripe * ramp((y - 45) / 42) * (0.94 - 0.48 * ramp((y - 107) / 84)))
            .lerp(cream, ramp((64 - y + z * 0.28) / 20));
        },
        true,
        2,
        4,
      );
      leg.oval(0, 14, 13, 17, 14, 25, cream, 0, 16);
      for (let j = -1; j <= 1; j++) leg.oval(j * 10, 10, 30 - abs(j) * 3, 8, 9.8, 13, cream, 0, 10);
      const m = leg.mesh(fore ? "front paw" : "hind paw");
      m.position.set(side * (fore ? 35 : 40), 0, fore ? 132 : -141);
      const g = m.geometry,
        attr = g.attributes.position,
        raw = attr.array.slice();
      attr.setUsage(T.DynamicDrawUsage);
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 145, 0), 224);
      const weights = new Float32Array(raw.length);
      for (let i = 1; i < raw.length; i += 3) {
        const y = raw[i];
        weights[i - 1] = ramp((249 - y) / 192);
        weights[i] = ramp((155 - y) / 115);
        weights[i + 1] = ramp((y - 29) / 74) * ramp((249 - y) / 105);
      }
      const offset = (side === 1 ? 0.5 : 0) + (fore ? 0.21 : 0);
      const paw = new T.Vector3();
      paws.push(paw);
      legs.push((phase, walking, bob) => {
        const q = (phase + offset) % 1,
          swing = clamp((q - 0.56) / 0.44);
        const lift = sin(swing * PI) ** 2 * walking;
        const reach = (q < 0.56 ? 0.28 - q : 0.56 * ramp(swing) - 0.28) * 402 * walking;
        const bend = lift * (fore ? -31 : 25);
        paw.set(m.position.x, lift * 34, m.position.z + reach + 15).multiplyScalar(0.001);
        for (let i = 1; i < raw.length; i += 3) {
          attr.array[i] = raw[i] + lift * 34 * weights[i] + bob * (1 - weights[i - 1]);
          attr.array[i + 1] = raw[i + 1] + reach * weights[i - 1] + bend * weights[i + 1];
        }
        attr.needsUpdate = true;
        g.computeVertexNormals();
      });
    }

  // A hooked tail with gradually tapering dark rings. Its path follows the
  // rump, while the free end sweeps with a phase lag.
  const tailPart = part(body);
  const segments = 36,
    sides = 10;
  tailPart.rings(
    segments,
    sides,
    (t, u, v) => {
      const r = (17 - 6 * t) * Math.sqrt(clamp((1 - t) * 14));
      return [u * r, v * r, -t * 393];
    },
    (x, y, z, t) =>
      fur.clone().lerp(dark, max(ramp((sin(t * tau * 8 + 0.68 * sin(t * 23)) - 0.14) * 1.9), ramp((t - 0.87) * 14))),
  );
  const tail = tailPart.mesh("tail");
  tail.position.set(0, 257, -165);
  const geometry = tail.geometry,
    pos = geometry.attributes.position,
    original = pos.array.slice();
  pos.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 430);
  function wag(time, walking) {
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pitch =
        0.4 + ramp(t * 2.8) * (0.83 - 0.55 * walking) + ramp((t - 0.6) * 2.5) * (1.83 + 0.21 * sin(time * 1.4));
      const yaw = t * (0.64 * sin(time * 1.55 - t * 2.6) + 0.3 * sin(time * 2.5 - t * 4.1));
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

  let resting = false;
  function pose(time, distance, speed, interest, still, lookUp = 0) {
    const t = still ? 0 : time,
      phase = distance / 0.402;
    const walking = still ? 0 : ramp(speed / 0.28);
    const step = phase * tau;
    const bob = walking * 4 * sin(2 * step) + 1.5 * sin(2.7 * t);
    body.position.y = bob;
    face.position.set(
      3 * walking * sin(step),
      303 - 10 * walking - 2 * sin(2 * step) * walking + 1.1 * sin(t * 2.6),
      219 + walking * 4,
    );
    face.rotation.set(
      0.045 + 0.064 * sin(t * 1.6) + 0.08 * walking - lookUp * 0.91,
      interest * 0.74 + 0.13 * sin(t * 1.15),
      0.033 * sin(t * 1.54),
      "YXZ",
    );
    const blink = (t + (ginger ? 1 : 2)) % 4.81;
    eyes.scale.y = 1 - 0.95 * ramp(1 - abs(blink - 0.13) / 0.125);
    if (still && resting) return;
    resting = still;
    for (const animate of legs) animate(phase, walking, bob);
    wag(t, walking);
  }
  pose(0, 0, 0, 0, true);
  return { root, pose, paws };
}
