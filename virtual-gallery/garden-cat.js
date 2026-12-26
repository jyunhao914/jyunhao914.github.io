import {catGait} from "./cat-gait.js?v=atrium147";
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
  // A broad, faint sheen catches grazing light along the short coat.
  const fleece = texture => new T.MeshPhysicalMaterial({
    vertexColors: true, map: texture, roughness: .94,
    sheen: .27, sheenRoughness: .81, sheenColor: ginger ? 0xe1b17c : 0xbfbab0,
  });
  const coatMat = fleece(map);
  const wet = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.375 });
  const glints = new T.MeshBasicMaterial({ vertexColors:true });
  const gaze = new T.Vector4(), focus=new T.Vector3(), inverseHead=new T.Quaternion();
  // Skin and cornea have different microstructures. Quantities below
  // use undeformed local millimetres, even when the eyelids are closed.
  wet.onBeforeCompile=shader=>{
    shader.uniforms.felineGaze={value:gaze};
    shader.vertexShader="varying vec3 anatomy;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nanatomy=position;");
    shader.fragmentShader="varying vec3 anatomy;uniform vec4 felineGaze;\n"+
      shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        float pixel=max(.0001,length(fwidth(anatomy.xy)));
        if(anatomy.y > -10.){
          // Narrow, irregular stromal fibres blanket the iris. Contrast
          // fades at distance to avoid sparkle on small screens.
          // Both optical axes meet at the same head-space point.
          // Allow for the two sloping corneas either side of the bridge.
          float side=sign(anatomy.x);
          vec3 centre=vec3(side*23.,0.,47.);
          vec3 axis=normalize(felineGaze.xyz-centre);
          vec2 p=anatomy.xy-centre.xy+vec2(side*.72,.24)-axis.xy*10.6;
          float radius=length(p);
          float theta=atan(p.y,p.x);
          float slit=length(p/vec2(3.81+felineGaze.w,6.83));
          float flecks=sin(theta*81.+2.2*radius)+.81*sin(theta*126.-radius*.43)
            +.57*sin(theta*173.+1.41*radius);
          float fine=1.-smoothstep(.04,.57,pixel);
          float ring=1.-smoothstep(.0,.06+pixel*.14,abs(slit-1.135));
          vec3 iris=diffuseColor.rgb*(1.+.19*flecks*fine-.31*ring);
          float core=1.-smoothstep(.962-pixel*.07,1.03+pixel*.07,slit);
          vec3 pupil=vec3(.0035,.0048,.0051);
          vec3 lens=mix(iris,pupil,core);
          // Slightly broken reflection of high branches under the lid.
          float edge=2.7+.58*sin(1.6*p.x)+.24*cos(p.x*3.9);
          float halo=exp(-dot(p-vec2(-1.6,3.5),p-vec2(-1.6,3.5))*.087);
          lens+=vec3(.071,.092,.119)*halo*(.29+.71*smoothstep(edge-.48,edge+.48,p.y));
          diffuseColor.rgb=lens;
        }else{
          vec2 q=vec2(3.7*anatomy.x,3.7*anatomy.y+1.74*anatomy.z);
          q.x+=.5*mod(floor(q.y),2.);
          float pores=length(fract(q)-.5);
          float mask=1.-smoothstep(.034,.32,pixel);
          diffuseColor.rgb*=1.+(.13-.27*smoothstep(.16,.55,pores))*mask;
        }
      `);
  };
  // Bake continuous mackerel stripes at fur resolution, independent of the
  // mesh tessellation. The two atlas halves are the trunk and head.
  const pixels = new Uint8Array(256 * 256 * 4);
  const size = 1024;
  const pelage = new Uint8ClampedArray(size * size * 4);
  const markings = new T.DataTexture(pelage, size, size);
  markings.generateMipmaps = true;
  markings.magFilter = T.LinearFilter;
  markings.minFilter = T.LinearMipmapLinearFilter;
  markings.wrapS = T.RepeatWrapping;
  markings.needsUpdate = true;
  textures.push(markings);
  const tabby = fleece(markings);
  materials.push(coatMat, wet, glints, tabby);
  function paintFur(row, surface, paint) {
    for (let i = 0; i < 256; i++) {
      const a = ((i + 0.5) / 256 - 0.25) * tau,
        u = cos(a),
        v = sin(a);
      const offset = (random() - 0.5) * (row ? .005 : .011);
      for (let j = 0; j < 128; j++) {
        const t = clamp(j / 127 + offset * 0.5 + 0.0018 * sin(j * 0.34 + offset * 172));
        const [x, y, z] = surface(t, u, v);
        const col = paint(x, y, z, t, u, v);
        const k = 4 * ((row + j) * 256 + i),
          gain =
            grain[4 * ((j % 128) * 128 + (i % 128))] *
            (0.961 + random() * 0.095 + 0.039 * sin(i * 0.34 + 4 * sin(j * 0.084)));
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
    const scale = size / 256, half = size / 2;
    for (let y = 0; y < size; y++) {
      // Clamp each half independently. Wrap the ventral seam.
      const firstRow = y < half ? 0 : 128;
      const b = max(firstRow, min(firstRow + 127, (y + .5) / scale - .5)),
        j = min(firstRow + 126, b | 0), ty = b - j;
      for (let x = 0; x < size; x++) {
        const a = (x + .5) / scale - .5, i = Math.floor(a), tx = a - i;
        const l = (j * 256 + (i & 255)) * 4, r = (j * 256 + ((i + 1) & 255)) * 4;
        const n = (y * size + x) * 4;
        for (let c = 0; c < 3; c++) {
          const top = pixels[l + c] * (1 - tx) + pixels[r + c] * tx;
          const bottom = pixels[l + c + 1024] * (1 - tx) + pixels[r + c + 1024] * tx;
          pelage[n + c] = top + (bottom - top) * ty;
        }
        pelage[n + 3] = 255;
      }
    }
    // Each strand transports its root pigment over the adjacent skin.
    // Filter across its width as we paint so diagonal hairs stay fine.
    function strand(k, weight, red, green, blue) {
      pelage[k] += weight * (red - pelage[k]);
      pelage[k + 1] += weight * (green - pelage[k + 1]);
      pelage[k + 2] += weight * (blue - pelage[k + 2]);
    }
    for (let n = 0; n < 57000; n++) {
      const x = random() * size, y = random() * size;
      const head = y >= half, theta = (x / size - .5) * tau;
      const root = 4 * ((y | 0) * size + (x | 0));
      const zone = (y % half) / half;
      const length = 7 + random() * (head ? 18 : 13);
      const gain = .42 + 1.2 * random();
      const ripple = .092 * sin(x * .13 + 1.6 * sin(.072 * y)) + .047 * sin(.31 * x - .074 * y);
      const spread = ramp((abs(theta) - .06) / 1.1);
      // The hair parts above the bridge, fans across both cheeks and
      // turns under the jaw. On the breast it falls towards the feet.
      const flow = head
        ? Math.atan2(1.84 * sin(theta),
            1 - 1.68 * spread - 1.94 * ramp((zone - .54) / .21))
        : Math.atan2(1.47 * sin(theta), 1.15 - 1.08 * ramp((zone - .57) / .31));
      const bend = .23 * (random() - .5);
      const dx = sin(flow + ripple + bend), dy = -cos(flow + ripple + bend);
      const r = pelage[root] * gain, g = pelage[root + 1] * gain, b = pelage[root + 2] * gain;
      for (let i = 0; i < length; i++) {
        const t = i / length, curve = i * bend * (1 - t);
        const u = x + i * dx - curve * dy, v = y + i * dy + curve * dx;
        if (v < (head ? half : 0) || v >= (head ? size : half)) break;
        const l = Math.floor(u), j = Math.floor(v);
        const w = u - l, h = v - j;
        const strength = 3.65 * t * (1 - t);
        const a = l & (size - 1), c = (l + 1) & (size - 1);
        strand(4 * (j * size + a), strength * (1 - w) * (1 - h), r, g, b);
        strand(4 * (j * size + c), strength * w * (1 - h), r, g, b);
        if (j + 1 === half || j + 1 === size) continue;
        strand(4 * ((j + 1) * size + a), strength * (1 - w) * h, r, g, b);
        strand(4 * ((j + 1) * size + c), strength * w * h, r, g, b);
      }
    }
  }

  // Join the two sides of a UV seam, including on moving surfaces
  // whose normals have to be regenerated after each bend.
  function joinNormal(normal, a, b) {
    const x = normal.getX(a) + normal.getX(b);
    const y = normal.getY(a) + normal.getY(b);
    const z = normal.getZ(a) + normal.getZ(b);
    const inv = 1 / (Math.hypot(x, y, z) || 1);
    normal.setXYZ(a, x * inv, y * inv, z * inv);
    normal.setXYZ(b, x * inv, y * inv, z * inv);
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
      for (const [a, b] of edges) joinNormal(g.attributes.normal, a, b);
      if (material === tabby) groom(g, atlasRow > 0);
      const m = new T.Mesh(g, material);
      m.name = name;
      parent.add(m);
      return m;
    }
    return { rings, oval, loft, mesh, count:()=>p.length/3 };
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
      // Overlapping locks turn down from the shoulder and hip onto
      // the upper legs instead of stopping at the joint.
      const skirt = head ? 0 : ramp((247 - p.y) / 55) * ramp((78 - abs(abs(p.z) - 129)) / 43);
      const len = head ? 3.3 + 6.2 * cheek : 12.4 + 6 * ramp((169 - p.y) / 44) + 5.2 * ruff + 8.8 * skirt;
      if (head) t.set(p.x * .029, .97 - 1.41 * cheek - 1.57 * ramp((-p.y - 5) / 15), -1.14);
      else t.set(.003 * p.x, -.71 + .49 * n.y - ruff - .92 * skirt, -1 + .71 * ruff + .48 * skirt);
      // Local locks lean together. Sparse longer tips soften the outline.
      const lock = .19 * sin(p.y * .24 - p.z * .09 + .5 * sin(p.x * .37));
      t.addScaledVector(n, -t.dot(n)).normalize();
      across.crossVectors(t, n).normalize();
      t.multiplyScalar(len * (.41 + .65 * random())).addScaledVector(across, len * (lock + (random() - .5) * .27));
      t.addScaledVector(n, len * (.105 + .27 * random()));
      const start = points.length / 3;
      const u = uv.getX(a) * (1 - x) + uv.getX(b) * (x - y) + uv.getX(c) * y;
      const v = uv.getY(a) * (1 - x) + uv.getY(b) * (x - y) + uv.getY(c) * y;
      const gain = .83 + .42 * random(),
        w = (head ? .246 : .477 + .27 * skirt) * (.45 + random());
      for (let j = 0; j < 3; j++) {
        temp.copy(p);
        if (j === 2) temp.add(t);
        else temp.addScaledVector(n, -0.27).addScaledVector(across, j ? w : -w);
        points.push(temp.x, temp.y, temp.z);
        normals.push(n.x, n.y, n.z);
        const bright = j === 2 ? gain * 1.22 : gain * .87;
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

  // Match the broken dorsal stripes over the shoulder and hindquarters.
  function mantle(x, y, z, v) {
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
  }
  const trunk = part(body, tabby);
  trunk.loft(
    [
      [0, 217, -215, 0, 0],
      [0, 222, -204, 36, 46],
      [0, 230, -170, 61, 72],
      [0, 235, -132, 66, 76],
      [0, 236, -89, 58, 68],
      [0, 231, -57, 54, 70],
      [0, 224, -12, 59, 76],
      [0, 221, 36, 63, 80],
      [0, 223, 84, 62, 84],
      [0, 229, 126, 58, 86],
      [0, 239, 156, 54, 79],
      [0, 257, 181, 49, 69],
      [0, 275, 202, 43, 57],
      [0, 293, 221, 31, 40],
      [0, 302, 235, 0, 0],
    ],
    36,
    3,
    (x,y,z,t,u,v) => mantle(x,y,z,v),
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
  // The neck follows the occiput, not the muzzle. Share the translation
  // progressively with the crest and brisket, leaving the rib cage still.
  const nape = (y, z) => ramp((z - 91) / 131) * (.33 + .67 * ramp((y - 145) / 120));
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
    (out,i,x,y,z) => {
      const w=nape(y,z);
      out[i]=w;
      out[i+2]=-x*w*.006;
    },
    (out,i,x,y,z) => {
      const w=nape(y,z);
      out[i+1]=w;
      out[i+2]=(264-y)*w*.005;
    },
    (out,i,x,y,z) => {out[i+2]=nape(y,z);},
    (out,i,x,y,z) => {
      // The scapula glides beneath the coat as the leading paw reaches.
      const ridge=ramp((y-187)/109)*ramp(1-abs(z-103)/75);
      out[i]=ridge*1.7;
      out[i+1]=ridge*x*.115;
      out[i+2]=ridge*x*.22;
    },
    (out,i,x,y,z) => {
      // Rotate the croup with the advancing thigh. Leave the last rib
      // comparatively still and blend into the base of the tail.
      const pelvis=ramp((-z-39)/94);
      out[i]=pelvis*(142+z)*.12;
      out[i+2]=pelvis*x*.16;
    },
    // Arc length along the back stays nearly constant. Inside ribs
    // compress and the outside flank stretches as the head leads a turn.
    (out,i,x,y,z)=>{
      const v=Math.max(-1,Math.min(1,(z-4)/178));
      out[i]=22*v*v-6;
      out[i+2]=-x*v*.247;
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
    [38, -22, 66],
    [23, 8, 59],
    [0, 32, 32],
  ];
  function facialProfile(y, k) {
    const h = clamp((56 - y) / 110) * 11,
      i = min(10, Math.floor(h)),
      q = h - i;
    // Rounded caps where rings converge at the crown and chin.
    if (i === 0 || i === 10) {
      const t = i ? 1 - q : q;
      const pole = profiles[i ? 11 : 0][k], ring = profiles[i ? 10 : 1][k];
      return pole + (ring - pole) * Math.sqrt(t * (.52 + .48 * t));
    }
    const a = profiles[max(0, i - 1)][k],
      b = profiles[i][k],
      c = profiles[i + 1][k],
      d = profiles[min(11, i + 2)][k];
    return b + 0.5 * q * (c - a + q * (2 * a - 5 * b + 4 * c - d + q * (3 * (b - c) + d - a)));
  }
  const bell = (x, y) => Math.exp(-x * x - y * y);
  const mouthLine = x => -34 - .42 * abs(x) + 4.31 * (x / 18) ** 2;
  // The three staggered rows share the same roots in the pigmentation
  // and in the moving whiskers. Leave a little asymmetry on the pads.
  const whiskerRoots = [-1, 1].map(s => Array.from({length:12}, (_, i) => {
    const tier = i % 3, j = Math.floor(i / 3);
    return {
      x: s * (10.1 + 4.66 * j + .75 * tier + .9 * sin(i * 7 + 2 * s)),
      y: -17.91 - 4.27 * tier - 1.06 * j + .58 * cos(i * 17 + 4 * s),
    };
  }));
  function skin(x, y, v) {
    const rear = facialProfile(y, 1),
      front = facialProfile(y, 2),
      ax = abs(x);
    const z = rear + (front - rear) * (0.5 + 0.5 * v);
    if (v <= 0) return z;
    const socket = bell((ax - 23) / 14, (y - 6) / 12);
    const ridge = bell((ax-24)/19,(y-16-.22*(ax-19))/5.2);
    const chinTip = bell(x/18,(y+43)/7.1);
    const pad = bell((ax - 12.1) / 12.6, (y + 25.3) / 12.4);
    const pinch = bell((ax - 28) / 6.3, (y + 25) / 10);
    const crease = bell(x / 15, (y - mouthLine(x)) / 1.98);
    const cheek = bell((ax - 36) / 17, (y + 9) / 13);
    const bridge = bell(x / 12, (y + 10) / 20);
    return z + v * (6.6 * bridge + 13.5 * pad + 5.4 * cheek + 2.5 * ridge + 3.1 * chinTip
      - 3.2 * socket - 2.3 * pinch - 1.06 * crease - 2.62 * bell(x / 4, (y + 29) / 7));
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
    let recess = 0;
    if (r && y < -13 && y > -34 && ax < 32) {
      for (const dot of whiskerRoots[x > 0 ? 1 : 0])
        recess += bell((x - dot.x) / 1.42, (y - dot.y) / .84);
    }
    const split = bell(x / 1.38, (y + 29) / 7.1);
    const fold = bell(x / 17, (y - mouthLine(x)) / 1.39);
    const pinch = bell((ax - 29) / 7, (y + 25) / 12);
    return fur
      .clone()
      .lerp(chin, r * (0.36 + 0.32 * brow))
      .lerp(cream, r * (0.71 * brow + 0.86 * lid))
      .lerp(dark, .89 * m)
      .lerp(cream, r * blaze * (ginger ? .51 : .15))
      .lerp(lip, min(0.95, .61 * r * orbit + .77 * tear + 0.65 * temple))
      .lerp(cream, r * (.79 * lid + .62 * flare))
      .lerp(cream, max(whisker * r, ramp((-y - 24) / 19)))
      .lerp(lip, r * min(.89, .85 * recess + .49 * split + .56 * fold))
      .multiplyScalar(1 - r * (.29 * bell(ax / 11, (y + 23) / 8) + .33 * pinch)
        - .24 * ramp((-y - 36) / 13));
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

  const whiskers = [], detail = part(face, wet),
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
        const lining = ramp((-v - .56) * 7) * ramp((t - .08) * 7) * ramp((1.05 - t) * 6);
        const cartilage=bell((v+.66)/.103,(t-.46)/.42);
        const membrane=bell((u*s+.09)/.28,(t-.58)/.26);
        const spines=.64+.26*sin(37*u+18*t)+.10*sin(38*u-12*t);
        const shell = fur
          .clone()
          .lerp(dark, ramp(t) * 0.7)
          .lerp(cream, ramp((-v - 0.22) * 4) * 0.57);
        return shell.lerp(pink.clone().lerp(lip,.84*ramp((.69-t)*1.87))
          .lerp(chin,.21*membrane).multiplyScalar(.71+.35*spines),lining)
          .lerp(cream,.56*cartilage)
          .multiplyScalar((.69+.53*ramp((t-.04)*4)) * (1-.36*ramp((t-.78)*4)));
      },
    );
    for (let i = 0; i < 53; i++) {
      // Deeper pinna furnishings on the inner ridge. Roots sit on the
      // shell and tips curl outward under the light.
      const a=.11+.72*random(),w=(1-a)**.61,edge=i%2?1:-1;
      const u=edge*(.59+.16*sin(1.3*i)),v=Math.sqrt(1-u*u);
      const x=s*(16*a+5*sin(a*PI))+u*28*w;
      const z=-4*a+8*sin(a*PI)+22*v*w-16*w*v**5-11*s*u*w;
      const length=((s===edge?9:13)+random()*11)*(.43+.73*w);
      ear.rings(3,3,(t,dx,dz)=>[
        x-t*edge*length*(.41+.12*sin(i*2.6))+dx*.39*(1-t),
        a*64+u*s*4*w+t*length*(.51+.31*sin(i*38)),
        z+.36+t*length*(.68-.54*t)+dz*.51*(1-t)
      ],(x,y,z,t)=>chin.clone().lerp(cream,.39+.59*t).multiplyScalar(.68+.86*t));
    }
    const pinna = ear.mesh("ear");
    pinna.position.set(32 * s, 19, -12);
    ears.push(pinna);

    // Almond shaped eyelids, radial flecks in the iris and a dark limbus.
    const green = color(ginger ? 0x78a68e : 0xc0914a),
      amber = color(ginger ? 0xb9a753 : 0xdda96a);
    const rim = color(0x2e231d),
      sky = color(0x929fab);
    iris.rings(
      19,
      64,
      (t, u, v) => {
        const r = 1 - t,
          x = 23 * s + 11.1 * u * r;
        const y = (v > 0 ? 7.85 : 7.42) * v * r * (1 - .28 * (u * r) ** 2) + 1.12 * s * u * r;
        return [x, y, frontZ(x, 6 + y) + .87 + 5.27 * (1 - r * r)];
      },
      (x, y, z, t, u, v) => {
        const r = 1 - t;
        // Radial fibres stream out of the collarette. The upper lid
        // shades the cornea and the lower iris picks up warm bounced light.
        const streak=.5+.22*sin(149*u+59*v+4*r)+.19*sin(193*v-104*u+1.3*r)+.09*sin(67*u+6*r);
        const orbit=Math.hypot((x-22.7*s)/(ginger?4.72:4.4),y/7.73);
        const slit=ramp((.35-orbit)*8.1);
        const collar=ramp((1.43-orbit)*2);
        const stone=green.clone().lerp(amber,.14+.43*streak+.38*collar);
        stone.multiplyScalar((.64+.84*streak)*(1-.78*ramp((y+3.3)/9.8))*(1-.43*collar));
        const reflection=ramp((y-1.78-.82*sin(x*.8)-.46*sin(x*2.3))/1.6)*ramp((.91-r)*5.3);
        const crownShadow=1-.51*ramp((sin(x*.74+y*.91)+.42*cos(y*2.84))*.94);
        return stone.lerp(pupil,max(ramp((r-.76)*5.6),slit))
          .lerp(sky,.33*reflection*crownShadow)
          .lerp(rim,ramp((r-.91)*13));
      },
    );
    // A ridge folds down from the brow, with a pale lower rim.
    lids.rings(
      4,
      40,
      (t, u, v) => {
        const r = 1.119 - 0.185 * t,
          x = 23 * s + 11.1 * u * r;
        const y = 6 + (v > 0 ? 7.85 : 7.42) * v * r * (1 - .28 * u * u) + 1.12 * s * u * r;
        return [x, y - 6, frontZ(x, y) - 0.19 + (v>0?2.39:1.75) * sin(t * 2.23)];
      },
      (x, y, z, t, u, v) => {
        const tint = v > 0 ? dark.clone().lerp(lip, 0.94) : cream.clone().lerp(fur, 0.77);
        tint.lerp(fur,(1-ramp(t*2.2))*.81);
        return tint.lerp(pupil,.94*ramp((t-.18)*1.88))
          .lerp(chin,(v<0?.21:.04)*bell((t-.65)/.18,(u-.23*s)/.54));
      },
    );
    // Paired reflections follow the curved cross section of the lens.
    for(const [dx,y,r,hue] of [[-2.18,2.98,1.19,0xf2faf9],[.22,3.34,.49,0xbbd4db]]){
      const x=23*s+dx;
      const cornea=frontZ(x,y+6)+.87+5.27*(1-(dx/11.1)**2-((y-dx*s*.1)/7.85)**2);
      light.oval(x,y,cornea+.21,r,.61*r,.35,color(hue),.22,8);
    }
    for(let i=0;i<12;i++){
      const tier=i%3,j=Math.floor(i/3);
      const {x,y}=whiskerRoots[s>0?1:0][i];
      const spread=3.2*(random()-.5),rise=3.4*(random()-.5);
      const z=frontZ(x,y);
      const length=(42+random()*34+4*j+spread)*(1-.12*tier);
      const bend=sin(13*i+7*s)+.5*cos(5*i-6*s);
      const tint=cream.clone().lerp(chin,.13+.19*cos(7*i));
      skull.oval(x,y,z+.09,.48,.31,.41,dark,0,6);
      whiskers.push({start:skull.count(),s,bend,tier});
      skull.rings(6,4,(t,u,v)=>{
        const radius=(.245+.065*sin(14*i))*(1-.92*t);
        return [
          x+s*length*t,
          y+(16-8*tier+5*bend+rise)*t-(15+7*tier+3*bend)*t*t+u*radius,
          z+(16+5*bend)*t-(22+6*j+5*bend)*t*t+v*radius*s,
        ];
      },(x,y,z,t)=>tint.clone().lerp(fur,.51*(1-ramp(4*t))).multiplyScalar(.96+.3*t));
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
        return [x, y + u * .27 * (1 - t), frontZ(x, y) + .68 + v * s * .34 * (1 - t)];
      },
      lip,
    );
  }
  // The nose leather wraps around a pair of recessed nostrils,
  // separated by a fine cleft that continues towards the upper lip.
  detail.rings(15,20,(t,u,v)=>{
    const w=Math.min(1,1.22*Math.pow(1-t,.74))*ramp(t*10);
    const x=8.8*u*w,y=-13.6-10.5*t-.83*u*u+.62*bell((abs(x)-4.4)/2.5,(t-.18)*7);
    const lobe=bell((abs(x)-4.81)/2.3,(y+17.4)/2.4);
    const groove=bell(x/.78,(y+20)/4);
    return [x,y,71.4+6.37*v*w+.82*lobe-.53*groove];
  },(x,y,z,t,u,v)=>{
    const ridge=.36*ramp((y+21)*.26);
    const fleck=.051*(sin(9*x+14*y)+cos(15*x-4*y));
    const rim=.56*ramp((.31-abs(v))/.28)+.29*ramp((.18-t)*6);
    return pink.clone().lerp(lip,.13+.46*bell(x/1.06,(y+20)/4.4)+rim)
      .lerp(color(0xe8ad95),ridge).multiplyScalar(.79+fleck+.19*ramp((y+18)*.53));
  });
  for(const s of [-1,1]){
    detail.oval(s*5,-17.87,76.65,2.03,.78,1.07,color(0x442122),s*.83,12);
  }
  detail.rings(
    10,
    6,
    (t, u, v) => {
      const y = -22 - 12.4 * t;
      return [u * .215, y, frontZ(0, y) + .63 + v * .31];
    },
    lip,
  );
  // Trace a soft, slanted crease over the muzzle. On a blink the
  // eyelids meet on the face and cover both the cornea and its highlights.
  const closing=[];
  function closeOver(mesh,cover){
    closing.push(deformation(mesh,(a,i,x,y,z)=>{
      const u=(abs(x)-23)/11.1;
      const crease=-1.84+1.23*u+1.99*u*u;
      // Keep the soft edge just proud of the coat without leaving
      // a floating eye or reflection in front of the closed lid.
      const closed=crease+(cover?.14:.055)*y;
      a[i+1]=closed-y;
      a[i+2]=frontZ(x,6+closed)+(cover?1.18:-.73)-z;
    }));
  }
  closeOver(lids.mesh("eyelids"),true);
  const whiskerMotion=deformation(skull.mesh("mask"),(a,i)=>{
    const index=i/3;
    for(const w of whiskers){
      const j=index-w.start;
      if(j<0 || j>=35)continue;
      const tip=(Math.floor(j/5)/6)**2;
      a[i]=-w.s*tip*(2+w.tier);
      a[i+1]=(w.bend+4-w.tier)*tip;
      a[i+2]=(13+2*w.bend)*tip;
      break;
    }
  });
  detail.mesh("nose");
  closeOver(iris.mesh("eyes"),false);
  closeOver(light.mesh("catchlight"),false);

  // Weight each vertex to the paw, elbow / hock and shoulder. The full foot
  // stays flat through stance and the back knee flexes forward on recovery.
  const legs = [], limbs = [],
    paws = [], gait = catGait(root);
  for (const fore of [true, false])
    for (const side of [-1, 1]) {
      const leg = part(rig);
      leg.loft(
        fore
          ? [
              [0, 268, -18, 0, 0],
              [0, 236, -9, 20, 28],
              [0, 210, -8, 24, 37],
              [0, 182, -10, 24, 35],
              [0, 143, -16, 22, 27],
              [0, 109, -9, 18, 20],
              [0, 60, -1, 15, 17],
              [0, 31, 2, 14, 15],
              [0, 15, 7, 13, 15],
              [0, 8, 8, 0, 0],
            ]
          : [
              [0, 273, -4, 0, 0],
              [0, 235, -3, 24, 42],
              [0, 204, 1, 28, 54],
              [0, 164, 13, 29, 44],
              [0, 136, 17, 24, 34],
              [0, 109, -2, 19, 25],
              [0, 80, -22, 16, 21],
              [0, 61, -17, 14, 17],
              [0, 32, -5, 14, 16],
              [0, 14, 3, 12, 15],
              [0, 8, 5, 0, 0],
            ],
        18,
        3,
        (x, y, z) => {
          // The bars split around the carpus and hock and trail back
          // up the outer thigh. Give the inner leg a cream lining.
          const outside = ramp(.54 + side * x / 31);
          const arc = y * .184 + z * .058 + sin(x * .13) * .42 - max(0, y - 125) * .062;
          const dapple = sin(.16 * z + .073 * y + side) * cos(.076 * y - x * .091);
          const stripe = ramp((cos(arc + .89 * dapple) + .32 * dapple - .13) * 1.58);
          const pigment = fur
            .clone()
            .lerp(dark, stripe * (.65 + .35 * outside) * ramp((y - 38) / 46) * (.88 - .32 * ramp((y - 113) / 91)))
            .lerp(
              cream,
              ramp(((ginger ? 53 : 44) - y + z * 0.29 + side * 5 + sin(x * .21 - z * .1) * 6) / 22),
            )
            .lerp(chin,.19*(1-outside)+.12*ramp((y-111)/69))
            .multiplyScalar(1 - .18*ramp((170-y)/30)*ramp((y-68)/59) - .26*ramp((8-y)/9));
          pigment.multiplyScalar(1 - .31 * (1 - outside) * ramp((y - 36) / 97));
          if(y<127)return pigment;
          const flank=mantle(x+side*(fore?33:39),y,z+(fore?128:-136),(y-230)/80);
          return pigment.lerp(flank,ramp((y-127)/102));
        },
        true,
        2,
        4,
      );
      const pawCoat = (x,y,z) => {
        // Cream toe tips, warm carpal pad and faint partings where
        // the individual toe tufts turn away from their neighbour.
        const cleft=ramp((z-23)/12)*ramp((cos(.76*x)-.32)*1.46);
        return cream.clone().lerp(chin,.17+.12*sin(z*.29))
          .multiplyScalar((.39+.61*ramp(y/13))*(1-.24*cleft));
      };
      leg.oval(0, 13.2, 13, 17.6, 13.5, 25, pawCoat, 0, 16);
      for (let j = -1.5; j <= 1.5; j++) {
        leg.oval(j*8.25, 9, 32 - abs(j)*3.9, 6.8, 9.2, 12, pawCoat, 0, 10);
      }
      const m = leg.mesh(fore ? "front paw" : "hind paw");
      limbs.push(m);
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
      const blend=t=>.72*clamp(t)+.28*ramp(t);
      for (let i = 1; i < raw.length; i += 3) {
        const y = raw[i];
        weights[i-1]=fore?0:1-blend((y-29)/(ankle-29));
        weights[i]=1-blend((y-ankle)/(knee-ankle));
        weights[i+1]=blend((y-knee)/(top-knee));
      }
      // Keep each cross section nearly perpendicular to its bone.
      // A horizontal section would flatten the forearm in a long stride.
      const span=19,sections=(fore?9:10)*3+1;
      const centreY=new Float32Array(sections),centreZ=new Float32Array(sections);
      const paw = new T.Vector3();
      paws.push(paw);
      const foot=gait.feet[legs.length];
      // The rigid toe region is below the first bend. Keep only its
      // lower shell for contact on a rounded or slanted stepping stone.
      const sole=[];
      for(let i=0;i<raw.length;i+=3){
        if(raw[i+1]<18)sole.push(raw[i]*.001,raw[i+1]*.001,(raw[i+2]-15)*.001);
      }
      foot.sole=new Float32Array(sole);
      legs.push((bob, lean) => {
        const {rise,reach,tip,sideShift:shift,yaw}=foot;
        // The carpus folds on recovery. Tuck the toes under while they
        // clear the ground and unfold before contact, even on a step.
        const tuck=foot.planted?0:ramp(foot.lift/.033)*ramp(1-abs(foot.swing-.40)/.37);
        const tilt=tip+(fore?.32:.13)*tuck;
        const c=cos(yaw),s=sin(yaw);
        const contact=foot.planted?1:1-ramp(foot.swing*3);
        const gradeX=contact*foot.across,gradeZ=contact*foot.along;
        const balance=(fore ? spine[0]*6 : spine[1]*7)+lean
          +gait.arc*(fore?7:4)+gait.bank*9+(fore?breast:rump);
        // The elbow folds backwards, while the hind hock retracts and
        // the stifle passes forward. Roll the toes only in the air.
        const flex=min(1,foot.lift/.043);
        const roll=fore ? spine[0]*side : spine[1]*side;
        // A sliding scapula extends the foreleg. The hind metatarsus
        // rolls forward under load and folds back as the toes lift.
        const pushOff=ramp((-reach-19)/109)*(1-.45*flex);
        const shoulderZ=(fore?-9:-2)+(fore?.30:.11)*reach-5*roll-body.rotation.y*m.position.x;
        const shoulderY=top+bob-sin(gait.pitch-.051*gait.transfer)*m.position.z-4*roll-(fore?11:8)*ramp((abs(reach)-43)/100);
        // Unfold the rear ankle as the planted foot trails the hips. Keeping
        // it vertical would drag the whole thigh away from the pelvis.
        const hockZ=fore?reach+2:max(reach*.82-22-11*flex+25*pushOff,reach+47-foot.clearance);
        const hockY=fore?ankle+rise:16+rise+Math.sqrt(max(22**2,68**2-(reach+1-hockZ)**2));
        // Two-link solve in the sagittal plane, opposite bending direction
        // for elbow and stifle. Allow a soft extension at maximum reach.
        const dz=hockZ-shoulderZ,dy=shoulderY-hockY;
        const length=Math.max(1,Math.hypot(dz,dy));
        const upper=94,lower=fore?112:72;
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
          const soleY=tx*gradeX+tz*(gradeZ-tilt);
          attr.array[i]=y+rise*pad+(hockY-ankle)*hock+kneeY*joint+(shoulderY-top)*blade+soleY*toe;
          attr.array[i+1]=raw[i+1]+reach*pad+(hockZ-(fore?2:-22))*hock+kneeZ*joint
            +(shoulderZ+(fore?9:0))*blade+toe*(twistZ+tilt*(y-19));
        }
        const P=attr.array;
        for(let j=0;j<sections;j++){
          const a=3*span*j;
          centreY[j]=(P[a+1]+P[a+28])*.5;
          centreZ[j]=(P[a+2]+P[a+29])*.5;
        }
        for(let j=1;j<sections-1;j++){
          const index=3*span*j,height=raw[index+1];
          const weight=ramp((height-39)/40)*ramp((230-height)/44);
          if(!weight)continue;
          // Average the bone tangent over a wider arc through the thigh.
          // This keeps the muscular envelope rounded over a flexed joint.
          const above=max(0,j-2),below=min(sections-1,j+2);
          const slope=weight*(fore?.78:.54+.24*ramp((123-height)/45))*Math.atan2(centreZ[above]-centreZ[below],
            max(11,centreY[above]-centreY[below]));
          const a=cos(slope)-1,b=sin(slope);
          for(let i=index;i<index+span*3;i+=3){
            const extent=P[i+2]-centreZ[j];
            P[i+1]-=b*extent;
            P[i+2]+=a*extent;
          }
        }
        attr.needsUpdate = true;
        g.computeVertexNormals();
        const normal=g.attributes.normal;
        // UVs split the back of each ring. Join the shading normals again
        // after bending so a moving highlight cannot reveal a seam.
        for(let i=0;i<span*sections;i+=span)joinNormal(normal,i,i+span-1);
        // The upper-leg surface runs under the shoulder. Sweep its
        // lighting normal around the flank instead of drawing a hard edge.
        for(let j=0;j<normal.count;j++){
          const h=raw[3*j+1];
          if(h<110)continue;
          const blend=.81*ramp((h-110)/76)*ramp(side*normal.getX(j)+.42);
          const posZ=P[j*3+2]+m.position.z;
          const x=normal.getX(j)*(1-blend)+side*blend;
          const y=normal.getY(j)*(1-blend)+(h-230)*.009*blend;
          const z=normal.getZ(j)*(1-blend)-.68*blend*ramp((-posZ-158)/50);
          const inv=1/(Math.hypot(x,y,z)||1);
          normal.setXYZ(j,x*inv,y*inv,z*inv);
        }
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
  // The base follows the pelvis while the middle and tip lag behind
  // a turn. Integrate tangents at fixed arc length, including the hook.
  let previousTime=0,previousYaw=0,balance=0,tipLag=0;
  function wag(time,walking,trot,attention,greeting,still) {
    const elapsed=time-previousTime;
    const dt=still||elapsed<=0||elapsed>.38 ? 0 : elapsed;
    const yawDelta=root.rotation.y-previousYaw;
    const turn=dt?Math.atan2(sin(yawDelta),cos(yawDelta))/dt:0;
    if(!dt)balance=tipLag=0;
    balance+=(Math.tanh(turn*.68)-balance)*(1-Math.exp(-dt*8.6));
    tipLag+=(balance-tipLag)*(1-Math.exp(-dt*4.7));
    previousTime=time;previousYaw=root.rotation.y;
    const wave=time+(ginger ? 0 : 1.6);
    const curl=.23*sin(.84*wave)+.16*cos(1.35*wave);
    const lift=.35+.4*attention-.32*walking-.12*trot+curl;
    const flick=ramp(1-abs(wave%6.4-2.8)/.81);
    tail.position.x=spine[1]*6-3.24*spine[7]+15*gait.arc;
    let x=0,y=0,z=0;
    for(let i=0;i<=segments;i++){
      const t=i/segments;
      const middle=ramp(t/.55);
      const tip=ramp((t-.54)/.46);
      const sway=sin(wave*1.57-t*4.8);
      let pitch=.38+lift-.89*middle+.17*sway+.15*sin(wave*.78+t*5.74)
        +tip*(1.61+.25*sin(wave*2.18));
      let yaw=t*(.82*sin(wave*1.29-t*3.5)+.42*sin(wave*2.35-t*6))
        +.13*sin(wave*1.5-t)+.48*tip*flick*sin(wave*9.21-t*3);
      // During a cheek rub the lifted tail bends to one side before
      // turning in over the back. It should never become a straight rod.
      const reach=ramp(t/.46),hook=ramp((t-.58)/.42);
      const hello=.61+1.27*reach-.54*middle+.11*sway+hook*(1.63+.24*cos(wave*2.2));
      pitch+=greeting*(hello-pitch);
      const bend=.69*sin(t*5.5+.88*sin(wave*1.45))
        +.28*sin(wave*2.11-t*2.2)-.61*hook+.37*hook*cos(wave*1.78);
      yaw+=greeting*(bend-yaw);
      yaw+=.31*balance*(1-t)+.69*tipLag*t-.09*spine[7]*(1-middle);
      yaw=1.42*Math.tanh(yaw/1.42);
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
    const normals = geometry.attributes.normal;
    for (let a = 0; a < normals.count; a += sides + 1) joinNormal(normals, a, a + sides);
  }

  // Secondary short hair is attached only to the moving rig. Keep the
  // original Blender AO vertex order independent of this render layer.
  const brush=typeof document!=="undefined" ? comb(T,rig,body,limbs,tail,coatMat,random) : null;
  // Locate weight on the supporting pads. A planted paw stays behind as
  // the chest turns. The longer lever of the hindquarters follows later.
  // Use continuous support during liftoff and landing, including the
  // final corrective step after the route has already stopped.
  function support(start){
    let total=0,side=0;
    for(let i=start;i<start+2;i++){
      const foot=gait.feet[i];
      const load=foot.planted ? 1 : 1-ramp(foot.lift/.021);
      total+=load;
      side+=load*(foot.sideShift+foot.side*12);
    }
    return 26*Math.tanh(side/(48*max(1,total)));
  }
  let greetedAt,breast=0,rump=0,crouch=0,catchStep=0;
  function pose(time, distance, speed, interest, still, lookUp = 0, vocal = 0, affection = 0) {
    const t = still ? 0 : time;
    const {walking,trot,phase}=gait.step(time,still,floor);
    const step=phase*tau;
    const dt=t-previousTime;
    const reset=still||dt<0||dt>.38;
    if(reset)breast=rump=crouch=catchStep=0;
    const smooth=reset?0:1-Math.exp(-dt*16);
    breast+=(support(0)-breast)*smooth;
    rump+=(support(2)-rump)*(reset?0:1-Math.exp(-dt*10));
    // Compress under the shoulder as the leading paw takes weight,
    // lower into a tight pivot and let the haunches absorb a stop.
    let loading=0;
    for(const foot of gait.feet){
      if(!foot.planted)loading+=ramp((foot.swing-.62)/.38)*(foot.fore?1:.58);
    }
    catchStep+=(loading-catchStep)*smooth;
    const turn=abs(gait.arc)*(1-.55*trot);
    crouch+=((12*turn+7*max(0,-gait.transfer)+5*trot)-crouch)*smooth;
    const bob=gait.bob+.85*sin(2.7*t)-3.3*abs(gait.transfer)-crouch-7*catchStep;
    const attention = clamp(abs(interest) + abs(lookUp) * 2);
    const voice = still ? 0 : clamp(vocal);
    const greeting = still ? 0 : clamp(affection);
    const beat = (t + (ginger ? .46 : 2.8) + .23 * sin(t * .67)) % 5.8;
    const settle = greeting * (1 - .70 * walking);
    // Watch the route while moving. Look up in short glances, then
    // transfer attention to the visitor's hands, lower legs or the path.
    const glancePhase=(t+(ginger?1.79:3.23)+.28*sin(t*.93))%4.43;
    const glance=ramp(1-abs(glancePhase-1.12)/(.73+.26*settle));
    const alert=max(glance,voice,.48*ramp(1-abs(beat-.84)/.72));
    if(greeting<.025||still)greetedAt=undefined;
    else greetedAt??=t;
    const arrival=greetedAt===undefined ? 0 : ramp(1-abs(t-greetedAt-.63)/.62);
    const focusUp=lookUp*max(.62*arrival,(.18+.65*alert)*(1-.52*walking));
    const sniffDown=settle*ramp(1-abs(beat-4.31)/1.07);
    const inspect=(1-settle)*ramp(1-abs(glancePhase-3.19)/.93);
    const dip=.1*walking+.061*trot+(.175-.089*walking)*inspect+.46*sniffDown;
    const lift=focusUp-dip;
    const reach=walking*10-22*focusUp+7*inspect+5*sniffDown+8*trot;
    // Close the eyes as the cheek presses toward the visitor. Roll the
    // shoulder after the head, then release and re-establish eye contact.
    const rub = settle * ramp(1 - abs(beat - 2.26) / 1.24);
    const shoulder = settle * ramp(1 - abs(beat - 2.61) / 1.32);
    const side = Math.tanh(interest * 3.6 + .56 * sin(.74 * t));
    const lean = side * shoulder * 21;
    spine[0]=gait.front*.86;
    spine[1]=gait.back*.80;
    spine[2] = sin(t * 2.8);
    spine[6] = gait.blade;
    spine[7] = gait.pelvis;
    spine[8] = gait.arc;
    jaw[0] = voice;
    vocalMouth.visible = voice > 0.016;
    mouthPosition[0] = voice;
    // Pivot around the spine rather than swinging the chest around a paw.
    const pitch=gait.pitch-.051*gait.transfer;
    const lateral=(breast+rump)*.5;
    const counter=(breast-rump)/264;
    body.position.set(lateral+lean*.55+1.6*(spine[0]+spine[1])-4*gait.bank,bob+210*(1-cos(pitch)),-210*sin(pitch));
    body.rotation.y=counter;
    body.rotation.x=pitch+.012*(spine[1]-spine[0]);
    body.rotation.z = .016 * sin(t * 1.2) + .011 * spine[0] - lean * .002-.058*gait.bank;
    face.position.set(
      2.6*walking*sin(step)+side*(rub*23+6*settle)+14*sin(interest)+20*gait.arc-104*counter,
      310-26*walking-bob*.61-6*gait.transfer+3.2*sin(t*1.83)+31*focusUp+5*settle-13*shoulder-33*sniffDown-12*inspect-13*turn-9*trot,
      214+reach+rub*11-shoulder*7-11*(1-cos(interest)),
    );
    // Brief paired sniffs while the cat is standing beside a visitor.
    const sniff = (t + (ginger ? 1.7 : 4.1)) % 7.14;
    const snuffle = attention * (1 - walking) * ramp(1 - abs(sniff - 1) / .65) * sin(17 * sniff);
    face.position.z += snuffle * 3.4;
    const scan=.38*sin(1.5*t)+.32*Math.tanh(6*sin(2.28*t));
    whiskerMotion[0]=.42*snuffle+.13*sin(t*3.6)+.31*attention+.52*voice-.94*rub;
    face.rotation.set(
      -.005-.79*pitch+.038*sin(t*1.88)-lift-voice*.035+.15*shoulder+.055*snuffle,
      interest*(.83+.16*settle-.28*walking)-counter+.29*gait.arc*(1-attention)+.125*sin(t*1.03)*(1-attention*.75)-.42*side*rub,
      .044*gait.bank+.029 * sin(t * 1.54) - .061 * interest + .064 * ramp(1-abs((t%11)-6.9)/.91) - side * (.39 * rub + .092 * settle),
      "YXZ",
    );
    spine[3]=face.position.x-16*gait.arc-12*sin(face.rotation.y);
    spine[4]=face.position.y-309+13*sin(face.rotation.x);
    spine[5]=face.position.z-214+12*(1-cos(face.rotation.y));
    // The visitor draws the gaze before the head has fully turned.
    // Use one focus point for both eyes and let the head accommodate the
    // wider angle, preventing the pupils from drifting into the canthi.
    inverseHead.copy(face.quaternion).invert();
    const aim=lift+.1*lookUp*alert-.035*inspect;
    focus.set(sin(interest-counter)*cos(aim),sin(aim),cos(interest-counter)*cos(aim))
      .applyQuaternion(inverseHead);
    const depth=1650-790*attention-430*settle;
    const follow=.24+.72*attention;
    const u=.122*Math.tanh(focus.x*6.2)*follow+.035*scan;
    const v=.08*Math.tanh(focus.y*7.8)*follow+.012*cos(t*1.37);
    gaze.set(u*depth,v*depth,47+depth,.41*attention+.34*voice+.12*sin(.9*t));
    for (const [i, ear] of ears.entries()) {
      const delay = ginger ? 0.4 : 1.9;
      const twitch = ramp(1 - abs(((t + delay + i * 2.35) % 5.56) - 0.21) / 0.21);
      const side = i * 2 - 1;
      ear.rotation.y = 0.088 * side + 0.06 * sin(t * 1.4 + i) - interest * 0.36 + 0.61 * side * twitch;
      ear.rotation.x = -0.055 + 0.064 * sin(t * 2.1 + i) + lift * 0.35 - 0.18 * twitch;
      ear.rotation.z = -side * (0.097 + 0.048 * sin(t * 1.16 + i) + 0.23 * twitch + .16 * rub);
    }
    const blink = (t + (ginger ? 1 : 2) + .31 * sin(.91 * t)) % 5.19;
    const squint = ramp(1 - abs(blink - 3.42) / .68);
    const lid = ramp(1 - abs(blink - .19) / (blink < .19 ? .12 : .21));
    const slowBlink = settle * ramp(1 - abs(beat - 2.24) / (beat < 2.24 ? .81 : 1.13));
    const relaxed=.175+.042*sin(.91*t+.24)-.082*attention;
    const close=1-(1-max(lid,slowBlink))*(1-relaxed-.14*squint-.076*voice-.12*settle);
    for(const weights of closing)weights[0]=close;
    for (const animate of legs) animate(bob,lean);
    wag(t,walking,trot,attention,greeting,still);
    brush?.();
  }
  pose(0, 0, 0, 0, true);
  return {root,pose,paws,gait};
}


// Barycentric follicles follow the IK deformation, including the stripe
// colours and baked occlusion of their own skin. Each tapered guard hair
// follows the local direction of the limb, not a fixed axis in the room.
// All four legs and the full tail share a single draw and shadow caster.
function comb(T,rig,body,limbs,tail,material,random){
  const data=[],uv=[];
  const transform=new T.Matrix4();
  for(const mesh of [...limbs,tail]){
    const {position:p,normal:n,color:c,uv:tex}=mesh.geometry.attributes;
    const plume=mesh===tail;
    const columns=plume?10:18;
    const rows=plume?48:(mesh.name==="front paw"?27:30);
    const first=uv.length/6;
    const roots=[];
    for(let row=1;row<rows-1;row++){
      const a=row*(columns+1),y=p.getY(a);
      const ankle=plume?1:T.MathUtils.smoothstep(y,20,109);
      if(!plume && (y>246 || y<22))continue;
      const length=plume?14:5+10*ankle+3*T.MathUtils.smoothstep(y,115,173);
      const density=plume?4:y>98?4:2;
      for(let i=0;i<columns*density;i++){
        const cell=a+Math.floor(i/density);
        const u=random(),v=random(),bottom=u+v>1;
        // The two triangles use opposite corners of the same grid cell.
        const b=cell+1,d=cell+columns+1,e=d+1;
        const l=bottom?e:cell,w=bottom?u+v-1:1-u-v;
        const s=bottom?1-v:u,t=bottom?1-u:v;
        const len=length*(.45+.66*random());
        const gain=.79+.56*random();
        const width=(.31+.29*ankle)*(.43+.88*random());
        roots.push(l,b,d,w,s,t,len,(random()-.5)*len*.42,len*(.13+.23*random()),width,gain);
        const X=tex.getX(l)*w+tex.getX(b)*s+tex.getX(d)*t;
        const Y=tex.getY(l)*w+tex.getY(b)*s+tex.getY(d)*t;
        uv.push(X,Y,X,Y,X,Y);
      }
    }
    data.push({first,mesh,p,n,c,roots:new Float32Array(roots),version:-1});
  }
  const g=new T.BufferGeometry();
  const field=()=>new T.BufferAttribute(new Float32Array(3*uv.length/2),3);
  g.setAttribute("position",field().setUsage(T.DynamicDrawUsage));
  g.setAttribute("normal",field().setUsage(T.DynamicDrawUsage));
  g.setAttribute("color",field());
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.boundingSphere=new T.Sphere(new T.Vector3(0,226,-138),505);
  const layer=new T.Mesh(g,material);
  layer.name="tabby guard hairs";
  layer.userData.overcoat=true;
  rig.add(layer);
  const {position,normal,color}=g.attributes;
  const root=new T.Vector3(),nrm=new T.Vector3(),tangent=new T.Vector3(),across=new T.Vector3(),temp=new T.Vector3();
  return ()=>{
    body.updateMatrix();tail.updateMatrix();transform.multiplyMatrices(body.matrix,tail.matrix);
    for(const part of data){
      const {mesh,p,n,c,roots}=part;
      const tint=part.version!==c.version;
      let index=3*part.first;
      for(let k=0;k<roots.length;k+=11,index+=3){
        const a=roots[k],b=roots[k+1],d=roots[k+2],w=roots[k+3],s=roots[k+4],t=roots[k+5];
        root.fromBufferAttribute(p,a).multiplyScalar(w).addScaledVector(temp.fromBufferAttribute(p,b),s).addScaledVector(temp.fromBufferAttribute(p,d),t);
        nrm.fromBufferAttribute(n,a).multiplyScalar(w).addScaledVector(temp.fromBufferAttribute(n,b),s).addScaledVector(temp.fromBufferAttribute(n,d),t).normalize();
        tangent.fromBufferAttribute(p,d).sub(temp.fromBufferAttribute(p,b-1)).normalize();
        if(mesh===tail){
          root.applyMatrix4(transform);
          tangent.transformDirection(transform);nrm.transformDirection(transform);
        }else root.add(mesh.position);
        across.crossVectors(tangent,nrm).normalize();
        const width=roots[k+9];
        temp.copy(root).addScaledVector(nrm,-.18).addScaledVector(across,-width);
        position.setXYZ(index,temp.x,temp.y,temp.z);
        temp.addScaledVector(across,2*width);
        position.setXYZ(index+1,temp.x,temp.y,temp.z);
        temp.copy(root).addScaledVector(tangent,roots[k+6]).addScaledVector(across,roots[k+7]).addScaledVector(nrm,roots[k+8]);
        position.setXYZ(index+2,temp.x,temp.y,temp.z);
        for(let j=0;j<3;j++)normal.setXYZ(index+j,nrm.x,nrm.y,nrm.z);
        if(tint){
          temp.fromBufferAttribute(c,a).multiplyScalar(w);
          across.fromBufferAttribute(c,b);temp.addScaledVector(across,s);
          across.fromBufferAttribute(c,d);temp.addScaledVector(across,t);
          for(let j=0;j<3;j++){
            const gain=roots[k+10]*(j===2?1.24:.87);
            color.setXYZ(index+j,temp.x*gain,temp.y*gain,temp.z*gain);
          }
        }
      }
      if(tint){color.needsUpdate=true;part.version=c.version;}
    }
    position.needsUpdate=normal.needsUpdate=true;
  };
}
