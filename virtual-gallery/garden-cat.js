import {catGait} from "./cat-gait.js?v=feet188";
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
  const pink = color(0xcc877c);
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
  const glints = new T.MeshStandardMaterial({ vertexColors:true, roughness:.19 });
  const gaze = new T.Vector4(), focus=new T.Vector3(), inverseHead=new T.Quaternion();
  // Skin and cornea have different microstructures. Quantities below
  // use undeformed local millimetres, even when the eyelids are closed.
  wet.onBeforeCompile=shader=>{
    shader.uniforms.felineGaze={value:gaze};
    const varyings="varying vec3 anatomy, reflectedSky; varying vec2 lensOffset;\n";
    shader.vertexShader=varyings+shader.vertexShader.replace("#include <project_vertex>", `
      #include <project_vertex>
      anatomy=position;
      // The highlight belongs to the cornea rather than the moving iris.
      // Reflect the actual viewing ray in a smooth cap under each lid.
      vec2 lensXY=(position.xy-vec2(sign(position.x)*22.,-.4))/vec2(14.,13.7);
      vec3 cap=normalize(vec3(lensXY,sqrt(max(.05,1.-dot(lensXY,lensXY)))));
      vec3 eyeRay=isOrthographic ? vec3(0.,0.,1.) : normalize(-mvPosition.xyz);
      vec3 ray=reflect(-eyeRay,normalize(mat3(modelViewMatrix)*cap));
      reflectedSky=ray*mat3(viewMatrix);
      // The iris sits behind the cornea. Bend the sightline toward
      // the optical axis as it enters the aqueous chamber (n ~ 1.34).
      vec3 viewLocal=normalize(eyeRay*mat3(modelViewMatrix));
      vec2 slope=(viewLocal.xy-vec2(sign(position.x)*.13,0.)*viewLocal.z)/1.34;
      lensOffset=2.23*slope*inversesqrt(max(.37,1.-dot(slope,slope)));
    `);
    shader.fragmentShader=varyings+"uniform vec4 felineGaze;\n"+
      shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        float pixel=max(.0001,length(fwidth(anatomy.xy)));
        float daylight=1.;
        #if NUM_HEMI_LIGHTS > 0
          daylight=smoothstep(.14,1.18,hemisphereLights[0].skyColor.g);
        #endif
        if(anatomy.y > -10.){
          // Both optical axes meet at the same head-space point.
          // Allow for the two sloping corneas either side of the bridge.
          float side=sign(anatomy.x);
          vec3 centre=vec3(side*23.,0.,47.);
          vec3 axis=normalize(felineGaze.xyz-centre);
          vec2 p=anatomy.xy-centre.xy+vec2(side*.51,.24)-axis.xy*10.6-lensOffset;
          float radius=length(p);
          float theta=atan(p.y,p.x+1.e-6);
          // The pupil dilates across the iris in shade. In strong light
          // the tips sharpen and the radiating fibres become visible.
          vec2 uv=p/vec2(mix(6.28,3.23,daylight)+felineGaze.w,8.12);
          float slit=length(uv)+daylight*.35*abs(uv.x*uv.y);
          float fine=1.-smoothstep(.09,.68,pixel);
          // Folds in the stroma bunch at the rim of the contracting pupil.
          // The irregular collarette follows the pupil as it dilates.
          float twist=theta+.015*sin(17.*theta+.63*radius)+.02*sin(radius+5.*theta);
          float spokes=sin(39.*twist+.55*radius)+.69*cos(71.*twist-.35*radius)
            +.37*sin(121.*theta+1.64*radius);
          float ring=1.-smoothstep(.045,.14+pixel*.18,abs(slit-1.31-.085*spokes-.11*sin(13.*theta)));
          float lacuna=smoothstep(.80,1.89,spokes)*smoothstep(1.05,1.49,slit);
          vec3 iris=diffuseColor.rgb*(1.+(.13*spokes-.4*lacuna)*fine-.22*ring);
          iris*=mix(vec3(.56,.72,.82),vec3(.95,.9,.79),smoothstep(1.,1.56,slit));
          // The upper lid shades the recessed iris, not the reflection
          // on the cornea. The canthi catch a narrower band of shadow.
          vec2 orbital=vec2(anatomy.x-centre.x,anatomy.y);
          float lid=orbital.y-.11*side*orbital.x+.020*orbital.x*orbital.x;
          float overhang=smoothstep(.35,6.5,lid);
          iris*=mix(vec3(1.),vec3(.29,.37,.39),overhang);
          iris*=1.-.22*smoothstep(6.,10.3,abs(orbital.x));
          float edge=max(.028,fwidth(slit)*.57);
          float core=1.-smoothstep(1.-edge,1.+edge,slit);
          vec3 pupil=vec3(.0029,.0032,.0039);
          diffuseColor.rgb=mix(iris,pupil,core);
        }else{
          vec2 q=vec2(3.7*anatomy.x,3.7*anatomy.y+1.74*anatomy.z);
          q.x+=.5*mod(floor(q.y),2.);
          float pores=length(fract(q)-.5);
          float mask=1.-smoothstep(.034,.32,pixel);
          diffuseColor.rgb*=1.+(.18-.35*smoothstep(.16,.55,pores))*mask;
          // Pigment follows the recessed leather, with darker inner
          // corners. No raised dots on the silhouette of the nose.
          float x=abs(anatomy.x)-4.62;
          float y=anatomy.y+17.42-.36*x+.12*x*x;
          float dist=length(vec2(.46*x,y/max(.32,1.03-.18*x)));
          float rim=smoothstep(.61,1.23+pixel*.66,dist);
          diffuseColor.rgb*=mix(vec3(.062,.043,.056),vec3(1.),rim);
        }
      `).replace("#include <opaque_fragment>", `
        if(anatomy.y > -10.) {
          // Use a single wet highlight. The standard rough dielectric
          // reflection otherwise leaves a second white disc on the pupil.
          outgoingLight-=.61*reflectedLight.directSpecular+.65*reflectedLight.indirectSpecular;
          vec3 r=normalize(reflectedSky);
          // The high, cool opening above the planting is occluded near
          // the lids. One broad glimmer breaks up into finer reflections.
          float horizon=.34+.065*sin(13.*r.x+7.*r.z)+.054*sin(29.*r.z+16.*r.x)+.033*sin(51.*r.x+21.*r.z);
          float sheen=smoothstep(horizon-.075,horizon+.084,r.y);
          float attenuation=(.15+.85*daylight)*smoothstep(-5.,1.7,anatomy.y)*(1.-smoothstep(4.4,8.2,anatomy.y));
          float dapple=.4+.25*sin(19.*r.x+6.*r.z)+.2*sin(32.*r.z-13.*r.x)+.15*sin(76.*r.x+31.*r.z);
          vec3 sky=vec3(.069,.105,.135)*(.045+sheen*(.46+.54*dapple));
          float sparkle=0.;
          #if NUM_DIR_LIGHTS > 0
            vec3 sun=directionalLights[0].direction*mat3(viewMatrix);
            sparkle=pow(max(0.,dot(r,sun)),375.)*1.94;
          #endif
          // A second, oblique highlight comes from the bright patch
          // of sky beyond the tree. Its position varies with the viewer.
          vec2 aperture=vec2(r.x-.18,r.y-.52);
          float soft=exp(-29.*dot(aperture,aperture))*smoothstep(.22,.56,abs(r.z));
          float peak=soft*soft*soft*soft;
          outgoingLight+=attenuation*(sky+vec3(.91,.94,1.)*
            (sparkle+.047*soft+.52*peak));
        }
        #include <opaque_fragment>
      `);
  };
  // Bake continuous mackerel stripes at fur resolution, independent of the
  // mesh tessellation. The two atlas halves are the trunk and head.
  const pixels = new Uint8Array(256 * 256 * 4);
  const size = 1024;
  const pelage = new Uint8ClampedArray(size * size * 4);
  const markings = new T.DataTexture(pelage, size, size);
  markings.anisotropy=4;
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
      const length = 6 + random() * (head ? 14 : 12);
      const gain = .35 + 1.31 * random();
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
      const len = head ? 3.6 + 8.6 * cheek : 12.4 + 6 * ramp((169 - p.y) / 44) + 5.2 * ruff + 15 * skirt;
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

  // Sample the actual triangles of the cheek and pinna, including the
  // concave lining. This layer follows the ear pivots but leaves the
  // baked skin's vertex order and the jaw hinges unchanged.
  function undercoat(shell,side=0){
    const ear=side!==0;
    const {index,attributes}=shell.geometry;
    const {position,normal,color,uv}=attributes;
    const rows=ear?18:48,cols=ear?24:60;
    // Separate the furnishing seed from the baked guard hair sequence.
    const baseSeed=seed;
    seed=7531+(ginger?173:0)+side*1481;
    const p=new T.Vector3(),n=p.clone(),t=p.clone(),across=p.clone(),tip=p.clone(),base=p.clone();
    const points=[],normals=[],pigment=[],tex=[];
    const shade=new T.Color(),warm=cream.clone().lerp(chin,.58);
    for(let j=0;j<(ear?1750:5400);j++){
      const tri=3*Math.floor(random()*2*rows*cols);
      const a=index.getX(tri),b=index.getX(tri+1),c=index.getX(tri+2);
      const h=Math.sqrt(random()),k=h*random();
      const mix=(field,component)=>{
        const data=field.array,size=field.itemSize;
        return (1-h)*data[a*size+component]+(h-k)*data[b*size+component]+k*data[c*size+component];
      };
      p.set(mix(position,0),mix(position,1),mix(position,2));
      n.set(mix(normal,0),mix(normal,1),mix(normal,2)).normalize();
      let length,lift;
      if(ear){
        // Long white furnishings grow across the bowl from the inner
        // crest. Short russet down follows the outer rim toward the tip.
        const z=p.z+side*p.x*.39;
        const height=clamp(p.y/64);
        const dx=p.x-side*(16*height+5*sin(height*PI));
        const crest=ramp((z-4)/5)*ramp(abs(dx)/(4+7*(1-height)));
        const lock=.53+.45*sin(p.y*.46+z*.17);
        length=(3.2+crest*(7+5*lock))*(.57+.61*random())*(1-.82*height**3);
        lift=.12+.18*random()+.12*crest;
        const outward=dx>0?1:-1;
        t.set(side*.19-crest*outward*(.86+.44*lock),1,.12+.62*crest);
        shade.setRGB(mix(color,0),mix(color,1),mix(color,2));
        shade.lerp(warm,crest*(.24+.52*random())).multiplyScalar(.84+.36*height);
      }else{
        if(p.y< -28 || p.y>51 || p.z< -40)continue;
        const x=abs(p.x),eye=Math.hypot((x-23)/12,(p.y-6)/8.6);
        if(p.z>30 && (eye<1.12 || (x<15 && p.y< -8)))continue;
        const ruff=ramp((x-26)/30),pad=ramp((-p.y-2)/20);
        length=(2.4+9.4*ruff+2.1*pad)*(.46+.74*random());
        lift=.081+.162*random();
        t.set(p.x*.036,1.07-1.37*ruff-1.47*pad,-1.12-.68*ruff);
        shade.setScalar(1);
      }
      t.addScaledVector(n,-t.dot(n)).normalize();
      across.crossVectors(t,n).normalize();
      const lock=.17*sin(.33*p.y+.084*p.z+.5*cos(.47*p.x));
      tip.copy(p).addScaledVector(t,length).addScaledVector(n,length*lift)
        .addScaledVector(across,length*(lock+.27*(random()-.5)));
      const w=(ear?.23:.185)*(.58+.83*random());
      const gain=(ear?.61:.52)+random()*(ear?.66:1.04);
      for(const edge of [-1,1,0]){
        const q=edge?base.copy(p).addScaledVector(across,edge*w).addScaledVector(n,-.12):tip;
        points.push(q.x,q.y,q.z);
        normals.push(n.x,n.y,n.z);
        const value=gain*(edge?.77:1.37);
        pigment.push(shade.r*value,shade.g*value,shade.b*value);
        tex.push(mix(uv,0),mix(uv,1));
      }
    }
    seed=baseSeed;
    const g=new T.BufferGeometry();
    for(const [key,data] of [["position",points],["normal",normals],["color",pigment],["uv",tex]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,key==="uv"?2:3));
    const m=new T.Mesh(g,shell.material);
    m.userData.overcoat=true;
    m.name=ear?"pinna down":"cheek down";
    shell.add(m);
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
      .lerp(dark, .78*ramp((z-54)/65)*ramp((195-z)/44)*ramp((.85-abs(v+.06))/.32)*
        ramp((cos(.151*z+3.15*v+.92*sin(.12*y+.041*x))-.24)*1.63))
      .lerp(chin,.28*guard*ramp((.35-v)*1.7))
      .lerp(cream, ramp((-v - .58 + .09*sin(z*.057 + x*.08)) * 2.3 + ramp((z - 106) / 80) * .56))
      .multiplyScalar(1 - .29*ramp((210-y)/72) - .33*ramp((z-164)/47)*ramp((y-207)/58)
        - .19*stripe - .105*sin(2.65*v+.013*z)*ramp((y-184)/73));
  }
  const trunk = part(body, tabby);
  trunk.loft(
    [
      [0, 217, -215, 0, 0],
      [0, 221, -204, 37, 51],
      [0, 232, -170, 62, 80],
      [0, 237, -132, 67, 80],
      [0, 235, -89, 59, 78],
      [0, 232, -57, 55, 76],
      [0, 225, -12, 57, 79],
      [0, 222, 36, 62, 81],
      [0, 224, 84, 64, 88],
      [0, 232, 126, 57, 89],
      [0, 240, 156, 55, 85],
      [0, 255, 181, 51, 77],
      [0, 272, 202, 45, 64],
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
      const shoulder=z-132+.37*(y-235);
      const ridge=ramp((y-187)/105)*ramp(1-abs(shoulder)/76);
      const leading=ramp((y-211)/55)*ramp(1-abs(shoulder-22)/41);
      const trailing=ramp((y-191)/62)*ramp(1-abs(shoulder+21)/39);
      out[i]=ridge*3+4.3*(leading-trailing);
      out[i+1]=ridge*x*.136;
      out[i+2]=ridge*x*.353;
    },
    (out,i,x,y,z) => {
      // Rotate the croup with the advancing thigh. Leave the last rib
      // comparatively still and blend into the base of the tail.
      const pelvis=ramp((-z-39)/94);
      out[i]=pelvis*(142+z)*.12;
      out[i+2]=pelvis*x*.19;
      // The skin over the gluteals rolls forwards with the stifle.
      const thigh=ramp(1-abs(z+135+.35*(y-225))/66)*ramp((y-135)/59);
      out[i]+=3.7*thigh;
      out[i+1]=-x*thigh*.115;
    },
    // Arc length along the back stays nearly constant. Inside ribs
    // compress and the outside flank stretches as the head leads a turn.
    (out,i,x,y,z)=>{
      const v=Math.max(-1,Math.min(1,(z-4)/178));
      out[i]=22*v*v-6;
      out[i+2]=-x*v*.247;
    },
    (out,i,x,y,z)=>{
      const hollow=ramp(1-abs(z+22)/156);
      out[i+1]=hollow*(10+7*ramp((y-185)/105))-6*ramp((z-54)/102);
      out[i+2]=.038*(y-230)*Math.tanh(z/108);
    },
    // Fore and hind pads transfer load independently. Displace the dorsal
    // margin of each blade, the loose abdominal skin and the supporting hip.
    // Use the same shape for the hairs and their underlying follicles.
    ...[-1,1].map(side=>(out,i,x,y,z)=>{
      const blade=z-132+.37*(y-235);
      const sideWeight=ramp((side*x+14)/46);
      const underSkin=ramp((y-154)/72)*ramp(1-abs(blade)/77);
      const crest=ramp((y-233)/82)*ramp(1-abs(blade)/66);
      out[i]=side*sideWeight*(5.6*underSkin-3.2*crest);
      out[i+1]=(4.3*underSkin+14*crest)*sideWeight;
      out[i+2]=-10*crest*sideWeight;
    }),
    (out,i,x,y,z)=>{
      const loin=ramp(1-abs(z+52)/142);
      const belly=ramp((211-y)/69);
      out[i]=.052*x*loin;
      out[i+1]=loin*(11*ramp((y-211)/71)+9*belly);
      out[i+2]=-belly*loin*14;
    },
  );

  // Sculpt the mask from crown to chin. Both the cornea and the coat
  // use the same underlying profile so the eye sits inside a socket.
  const mask = part(face, tabby, 128);
  const skull = part(face);
  const profiles = [
    // width, rear and front of skull at 10 mm intervals
    [0, -12, -12],
    [37, -43, 31],
    [51, -54, 43],
    [57, -58, 49],
    [59, -60, 52],
    [61, -58, 56],
    [65, -56, 58],
    [63, -50, 61],
    [51, -36, 65],
    [39, -22, 66],
    [24, 8, 60],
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
      return pole + (ring - pole) * Math.sqrt(t * (1.14 - .14 * t));
    }
    const a = profiles[max(0, i - 1)][k],
      b = profiles[i][k],
      c = profiles[i + 1][k],
      d = profiles[min(11, i + 2)][k];
    return b + 0.5 * q * (c - a + q * (2 * a - 5 * b + 4 * c - d + q * (3 * (b - c) + d - a)));
  }
  const bell = (x, y) => Math.exp(-x * x - y * y);
  const mouthLine = x => -33.42 - .48 * abs(x) + 5.82 * (x / 18) ** 2 - 1.24 * (x / 18) ** 4;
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
    const socket = bell((ax - 23) / 14.4, (y - 6) / 12.9);
    const ridge = bell((ax-24)/19,(y-16-.22*(ax-19))/5.2);
    const chinTip = bell(x/18,(y+43)/7.1);
    const pad = bell((ax - 13.4) / 14.2, (y + 25.1) / 10.8);
    const pinch = bell((ax - 28) / 6.3, (y + 25) / 10);
    const crease = bell(x / 15, (y - mouthLine(x)) / 1.98);
    const cheek = bell((ax - 36) / 17, (y + 9) / 13);
    const bridge = bell(x / 10, (y + 11.7) / 14.7);
    return z + v * (9.18 * bridge + 11.9 * pad + 4.53 * cheek + 3.63 * ridge + 2.87 * chinTip
      - 3.96 * socket - 3.34 * pinch - 1.47 * crease - 1.5 * bell(x / 4, (y + 29) / 7));
  }
  function frontZ(x, y) {
    return skin(x, y, Math.sqrt(max(0, 1 - (x / facialProfile(y, 0)) ** 2)));
  }
  function skullPoint(t, u, v) {
    const y = 56 - 110 * t,
      x = facialProfile(y, 0) * u;
    // Broad zygomatic arches narrow toward the jaw, while the back
    // of the skull blends into the fur of the neck.
    const jaw=ramp((-y+4)/34);
    const taper=ramp((abs(x)-30)/25)*(3.5+2.74*jaw-.87*bell((y+23)/8,0));
    return [x-Math.sign(x)*taper, y, skin(x,y,v)-ramp(-v)*jaw*6];
  }
  function maskPigment(x, y, z) {
    const ax = abs(x),
      r = ramp((z - 9) / 30);
    const a = ax + 0.8 * sin(0.52 * y + 0.3 * x) + 0.39 * sin(0.48 * z);
    const crown = cos(.352 * a - .079 * y + .53 * sin(y * .19) + .42 * sin(x * .38)
      + .42*sin(.16*z-.25*x) + .026 * Math.tanh(x/12)*y);
    const bridge = bell((a - 4 - .27 * (y - 22)) / 2.6, (y - 25) / 11);
    const browHook = bell((a - 9 + .21*(y-25)) / 2.5,(y-22)/6);
    const blaze = bell((x + 1.4 * sin(y * .14)) / (6.4+.03*(y+6)**2), (y+9)/20);
    const brow = bell((a - 22) / 18, (y - 17) / 6);
    const orbit = bell((ax - 23) / 18, (y - 6) / 14);
    const tear = bell((ax - 11 - y * 0.38) / 2.1, (y - 2) / 8);
    // The pale eye surround breaks into a short dark tear mark at the
    // inner corner and a pair of tapered swept bars across the temple.
    const orbitR=Math.hypot((ax-23)/13.6,(y-5.6-.12*(ax-23))/9.77);
    const aureole=bell((orbitR-1.21)/.40,0);
    const liner=bell((orbitR-.86)/.24,0);
    const eyeBar=bell((a-41)/15,(y-8-.31*(a-35)-.036*(z-32))/2.02);
    const whiskerBar=bell((a-45)/16,(y+7-.167*(a-32)-.085*(z-37))/2.74);
    const browM=bell((a-4.2-.37*(y-18)) / 2.84,(y-26)/10.4);
    const browFork=bell((a-8.3+.42*(y-18))/1.89,(y-21)/7.2);
    const lid = bell((ax - 23) / 14, (y + 3.4 - 0.19 * (ax - 23)) / 2.8);
    const temple = bell((ax - 40) / 11, (y - 10 - 0.49 * (ax - 35)) / 2.5);
    const flare = bell((ax - 29) / 19, (y - 16 - 0.23 * (ax - 25)) / 4);
    const whisker = ramp((-y - 9) / 11) * ramp((33 - ax) / 17);
    const cheek = cos(.33 * y - .132 * z + .58 * sin(.23 * y) + .04 * a + .67*sin(.121*z) + .33*sin(.31*x));
    const m = max(
      r * bell((a-9.2+.47*(y-23))/2.63,(y-23)/8),
      r * bell((a-9.2-.52*(y-23))/3.1,(y-25)/12),
      ramp((crown -.09) * 1.44) * ramp((y - 23 + .14 * ax) / 19),
      .68*bridge, .81*browHook, .96*browM, .78*browFork,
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
    const wing=bell(x/11,(y+20.8)/4.89);
    const flecks=.34*sin(.83*x+.46*y)+.31*cos(.94*y-.42*x)+.35*sin(.6*z-.8*x);
    const inner=bell(x/9,(y+7)/11);
    const noseBand=bell((a-5.6-.13*(y+9))/3.9,(y+7)/10);
    const cheekTuft=bell((a-16)/13,(y+24)/6);
    const fold = bell(x / 17, (y - mouthLine(x)) / 1.39);
    const pinch = bell((ax - 29) / 7, (y + 25) / 12);
    return fur
      .clone()
      .lerp(chin, r * (0.36 + 0.32 * brow))
      .lerp(cream, r * (0.47 * brow + 0.88 * lid))
      .lerp(dark, .89 * m)
      .lerp(cream, r * blaze * (ginger ? .24 : .10))
      .lerp(lip, min(0.95, .71 * r * orbit + .92 * tear + .88 * temple))
      .lerp(cream, r * (.86 * lid + .52 * flare))
      .lerp(cream,r*aureole*(.51+.21*ramp((6-y)/9))*(1-.84*m))
      .lerp(dark,r*liner*.81)
      .lerp(lip,r*max(.92*eyeBar,.69*whiskerBar,.54*tear))
      .lerp(cream, max(whisker * r, ramp((-y - 24) / 19)))
      .lerp(dark,r*(.17+.12*flecks)*inner)
      .lerp(fur,r*.39*noseBand)
      .lerp(cream,.53*r*cheekTuft)
      .lerp(lip,.61*r*wing)
      .lerp(lip, r * min(.89, .86 * recess + .39 * split + .74 * fold))
      .multiplyScalar(1 - r * (.29 * bell(ax / 11, (y + 23) / 8) + .33 * pinch)
        - .23 * ramp((-y - 36) / 13)+.093*flecks-.235*m
        -.23*r*liner-.25*wing*r);
  }
  paintFur(128, skullPoint, maskPigment);
  guardHairs();
  mask.rings(48, 60, skullPoint, maskPigment);
  const head=mask.mesh("tabby mask");
  undercoat(head);
  // The two mystacial pads slide forward together before a sniff. Use
  // the same field for skin, whisker roots, fine hairs and nasal leather.
  // Fade out before the lip line so opening the jaw remains independent.
  function protract(a,i,x,y,z){
    if(z<36||y>1||y< -33||abs(x)>41)return;
    const w=ramp((z-36)/23)*ramp((y+33)/7);
    const pad=w*bell((abs(x)-14)/14,(y+23)/9);
    const wing=w*bell(x/9.2,(y+17.8)/5.2);
    a[i]=Math.tanh(x*.31)*(.71*pad+.41*wing);
    a[i+1]=.62*pad+.43*wing;
    a[i+2]=1.83*pad+.86*wing;
  }
  const jaw = deformation(head, (out, i, x, y, z) => {
    const hinge = ramp((z + 16) / 64) * ramp((-y - 33) / 8);
    out[i + 1] = -8.9 * hinge;
    out[i + 2] = -2.2 * hinge;
  },protract);
  const fluff=deformation(head.getObjectByName("cheek down"),protract);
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
  // The medial corner slopes down to the tear duct. Keep the same
  // boundary for both halves of the lid and the underlying cornea.
  const lidHeight=(u,v,s)=>(v>0?7.94:7.74)*v*(1-.33*u*u)
    +1.1*s*u-1.46*ramp((-s*u-.58)/.42)+.36*u*u;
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
        const notch=bell((u*s-.98)*9,(t-.24)*13);
        const ridge=bell((u*s+.64)*8,(t-.5)*3.1);
        const cup=bell((u*s-.14)*3.4,(t-.41)*3.5);
        return [
          s * (16 * t + 5 * sin(t * PI)-3.3*notch) + u * 28 * w,
          61 * t + u * s * 4 * w + 2.2*bell((t-.95)/.09,0),
          -4 * t + 8 * sin(t * PI) - 22 * v * w - 16 * w * curl ** 5 - 11 * s * u * w + curl*(3.4*ridge-3.6*cup),
        ];
      },
      (x, y, z, t, u, v) => {
        const lining = ramp((-v - .6) * 7) * ramp((t - .11) * 7) * ramp((1.05 - t) * 6);
        const cartilage=bell((v+.68)/.12,(t-.42)/.43);
        const membrane=bell((u*s+.28)/.27,(t-.5)/.26);
        const spines=.68+.21*sin(37*u+18*t)+.11*sin(38*u-12*t);
        const shell = fur
          .clone()
          .lerp(dark, ramp(t) * 0.7)
          .lerp(cream, ramp((-v - 0.22) * 4) * 0.57);
        return shell.lerp(pink.clone().lerp(lip,.88*ramp((.73-t)*2.3))
          .lerp(chin,.43*membrane).multiplyScalar(.56+.46*spines),lining)
          .lerp(cream,.72*cartilage)
          .multiplyScalar((.55+.58*ramp((t-.04)*4)) * (1-.36*ramp((t-.78)*4)));
      },
    );
    for (let i = 0; i < 53; i++) {
      // Deeper pinna furnishings on the inner ridge. Roots sit on the
      // shell and tips curl outward under the light.
      const a=.13+.64*random(),w=(1-a)**.61,edge=i%2?1:-1;
      const u=edge*(.59+.16*sin(1.3*i)),v=Math.sqrt(1-u*u);
      const x=s*(16*a+5*sin(a*PI))+u*28*w;
      const z=-4*a+8*sin(a*PI)+22*v*w-16*w*v**5-11*s*u*w;
      const length=((s===edge?7:11)+random()*8)*(.43+.73*w);
      ear.rings(3,3,(t,dx,dz)=>[
        x-t*edge*length*(.48+.12*sin(i*2.6))+dx*.25*(1-t),
        a*61+u*s*4*w+t*length*(.51+.31*sin(i*38)),
        z-1.9+t*length*(.69-.51*t)+dz*.34*(1-t)
      ],(x,y,z,t)=>chin.clone().lerp(cream,.39+.59*t).multiplyScalar(.68+.86*t));
    }
    const pinna = ear.mesh("ear");
    pinna.position.set(32 * s, 19, -12);
    undercoat(pinna,s);
    ears.push(pinna);

    // Almond shaped eyelids, radial flecks in the iris and a dark limbus.
    const green = color(ginger ? 0x7b9980 : 0xa9844b),
      amber = color(ginger ? 0xd2c476 : 0xe9bc79);
    const rim = color(0x211a17);
    iris.rings(
      19,
      64,
      (t, u, v) => {
        const r = 1 - t,
          x = 23 * s + 11.1 * u * r;
        const y = lidHeight(u*r,v*r,s);
        return [x, y, frontZ(x, 6 + y) + .79 + 4.08 * (1 - r * r)];
      },
      (x, y, z, t, u, v) => {
        const r = 1 - t;
        // Radial fibres stream out of the collarette. The upper lid
        // shades the cornea and the lower iris picks up warm bounced light.
        const streak=.5+.22*sin(149*u+59*v+4*r)+.19*sin(193*v-104*u+1.3*r)+.09*sin(67*u+6*r);
        const orbit=Math.hypot((x-22.7*s)/(ginger?4.72:4.4),y/7.73);
        const collar=ramp((1.43-orbit)*2);
        const stone=green.clone().lerp(amber,.10+.32*streak+.32*collar);
        stone.multiplyScalar((.64+.84*streak)*(1-.78*ramp((y+3.3)/9.8))*(1-.43*collar));
        return stone.lerp(pupil,.81*ramp((r-.82)*6.4))
          .lerp(rim,ramp((r-.94)*17));
      },
    );
    // A ridge folds down from the brow, with a pale lower rim.
    lids.rings(
      4,
      40,
      (t, u, v) => {
        const r = 1.093 - .154 * t,
          x = 23 * s + 11.1 * u * r;
        const y = 6 + lidHeight(u*r,v*r,s);
        return [x, y - 6, frontZ(x,y)-.28+(v>0?2.22:1.77)*sin(t*1.91)];
      },
      (x, y, z, t, u, v) => {
        const tint = v > 0 ? dark.clone().lerp(lip, 0.94) : cream.clone().lerp(fur, 0.77);
        tint.lerp(fur,(1-ramp(t*2.2))*.81);
        return tint.lerp(pupil,.94*ramp((t-.18)*1.88))
          .lerp(chin,(v<0?.21:.04)*bell((t-.65)/.18,(u-.23*s)/.54));
      },
    );
    // A narrow wet meniscus under the lower lid catches grazing light.
    for(const [dx,span] of [[-4.82,1.43],[-1.23,2.12]]){
      const x=23*s+dx*s,u=dx/11.1,y=lidHeight(u*s,-Math.sqrt(.89-u*u),s);
      light.oval(x,y,frontZ(x,y+6)+1.61,span,.14,.15,color(0x9a8176),-.24*s,8);
    }
    for(let i=0;i<12;i++){
      const tier=i%3,j=Math.floor(i/3);
      const {x,y}=whiskerRoots[s>0?1:0][i];
      const spread=3.2*(random()-.5),rise=3.4*(random()-.5);
      const z=frontZ(x,y);
      const length=(43+random()*34+4*j+spread)*(1-.111*tier);
      const bend=sin(13*i+7*s)+.5*cos(5*i-6*s);
      const tint=cream.clone().lerp(chin,.13+.19*cos(7*i));
      skull.oval(x,y,z+.06,.29,.23,.27,dark,0,6);
      whiskers.push({start:skull.count(),s,bend,tier});
      skull.rings(6,4,(t,u,v)=>{
        const radius=(.219+.055*sin(14*i))*(1-.89*t);
        return [
          x+s*length*t,
          y+(22-9.5*tier+11*bend+rise+1.58*j)*t-(13+8*tier+3.7*bend)*t*t+u*radius,
          z+(17+5*bend)*t-(22+6*j+8*bend)*t*t+v*radius*s,
        ];
      },(x,y,z,t)=>tint.clone().lerp(fur,.51*(1-ramp(4*t))).multiplyScalar(.96+.3*t));
    }
    for (let i = 0; i < 4; i++) {
      const x=s*(25.4+i*3.1),y=21.3+.74*i;
      const tuft=sin(3.7*i+4.3*s);
      skull.rings(
        6,
        4,
        (t, u, v) => [
          x+s*t*(18+3.7*i+4.1*tuft)+u*.17*(1-t),
          y+(32+4*tuft-3.2*i)*t-(6+2.8*i)*t*t,
          frontZ(x,y)+(18+4*tuft)*t-13*t*t+v*.21*(1-t),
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
        return [x, y + u * .47 * (1 - t), frontZ(x, y) + .81 + v * s * .34 * (1 - t)];
      },
      lip,
    );
  }
  // The nose leather wraps around a pair of recessed nostrils,
  // separated by a fine cleft that continues towards the upper lip.
  detail.rings(15,20,(t,u,v)=>{
    const w=Math.min(1,1.19*Math.pow(1-t,.73))*ramp(t*7.1);
    const x=8.63*u*w,y=-13.36-10.05*t-1.11*u*u+1.57*bell((abs(x)-4.4)/2.5,(t-.18)*7);
    const lobe=bell((abs(x)-4.81)/2.3,(y+17.4)/2.4);
    const groove=bell(x/.78,(y+20)/4);
    const wing=abs(x)-4.62;
    const nostril=bell(wing/2.01,(y+17.42-.36*wing)/1.07);
    return [x,y,71.35+5.68*v*w+.68*lobe-.63*groove-1.17*nostril*max(0,v)];
  },(x,y,z,t,u,v)=>{
    const ridge=.52*ramp((y+21)*.26);
    const fleck=.051*(sin(9*x+14*y)+cos(15*x-4*y));
    const rim=.63*ramp((.38-abs(v))/.33)+.47*ramp((.17-t)*7);
    return pink.clone().lerp(lip,.13+.46*bell(x/1.06,(y+20)/4.4)+rim)
      .lerp(color(0xdb977f),ridge).multiplyScalar(.79+fleck+.19*ramp((y+18)*.53));
  });
  for(const s of [-1,1]){
    // The inset lining stays inside the wing, including at grazing angles.
    detail.oval(s*4.58,-17.44,73.84,1.58,.92,.61,color(0x412527),s*.59,12);
  }
  detail.rings(
    10,
    6,
    (t, u, v) => {
      const y = -22 - 12.4 * t;
      return [u * .14, y, frontZ(0, y) + .26 + v * .21];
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
      const tip=(Math.floor(j/5)/6)**1.81;
      a[i]=-w.s*tip*(2+w.tier);
      a[i+1]=(w.bend+4-w.tier)*tip;
      a[i+2]=(15+3.5*w.bend)*tip;
      break;
    }
  },protract);
  const noseMotion=deformation(detail.mesh("nose"),protract);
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
              [0, 236, -9, 23, 42],
              [0, 210, -8, 27, 41],
              [0, 182, -10, 25, 36],
              [0, 143, -16, 20, 24],
              [0, 109, -9, 17, 19],
              [0, 60, -1, 13, 15],
              [0, 34, 3, 14, 16],
              [0, 13.1, 12.6, 18.6, 24.7],
              [0, 1.3, 13, 0, 0],
            ]
          : [
              [0, 273, -4, 0, 0],
              [0, 235, -3, 27, 46],
              [0, 204, 1, 31, 53],
              [0, 164, 13, 26, 41],
              [0, 136, 17, 21, 27],
              [0, 109, -2, 17, 21],
              [0, 80, -22, 13, 14],
              [0, 61, -17, 13, 15],
              [0, 34, -1, 14, 16],
              [0, 13.1, 12.6, 18.6, 24.7],
              [0, 1.3, 13, 0, 0],
            ],
        18,
        3,
        (x, y, z) => {
          // The bars split around the carpus and hock and trail back
          // up the outer thigh. Give the inner leg a cream lining.
          const outside = ramp(.54 + side * x / 31);
          const arc = y * .184 + z * .058 + sin(x * .13) * .42 - max(0, y - 125) * .062
            + side*.49 + .47*sin(.042*y+.13*z) + .11*sin(x*.71 + z*.36);
          const dapple = sin(.16 * z + .073 * y + side) * cos(.076 * y - x * .091);
          const stripe = ramp((cos(arc + .89 * dapple) + .32 * dapple - .13) * 1.58);
          const pigment = fur
            .clone()
            .lerp(dark, stripe * (.65 + .35 * outside) * ramp((y - 38) / 46) * (.88 - .32 * ramp((y - 113) / 91)))
            .lerp(
              cream,
              ramp(((ginger ? 56 : 47) - y + z * 0.32 + side * 5 + sin(x * .21 - z * .1) * 6) / 26),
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
        const cleft=ramp((z-18)/17)*ramp((cos(.76*x)+.03)*1.2);
        const ankle=ramp((y-8)/17)*ramp((29-z)/18);
        const tip=ramp((z-31)/9);
        return cream.clone().lerp(chin,.26+.11*sin(z*.29)+.12*ankle+.09*tip)
          .multiplyScalar((.19+.81*ramp(y/15))*(1-.52*cleft-.082*tip+.04*sin(.76*x+.28*z)));
      };
      // Match the baked pad and four toe grids. The plantar surface
      // flattens under the metacarpals, the instep slopes into the
      // front digits and the two middle toes project furthest.
      leg.rings(8,16,(t,u,v)=>{
        const r=sin(PI*t),z=13-24*cos(PI*t);
        const heel=ramp((21-z)/18);
        const y=9.8+10.1*r*v+max(0,v)*r*(1.2*heel-2*ramp((z-15)/21));
        return [u*r*(15.3-1.2*heel),y-.88*ramp((6-y)/6)*ramp((y+.3)/2),z];
      },pawCoat);
      for (let j = -1.5; j <= 1.5; j++) {
        leg.rings(6,10,(t,u,v)=>{
          const r=sin(PI*t),outer=abs(j)-.5;
          const z=30.05-4.55*outer-12*cos(PI*t);
          const arch=1.58*(1-t)-.62*outer;
          const y=9+9.2*r*v+max(v,0)*r*arch;
          return [j*(7.65+.98*t)+6.53*r*u,y-1.03*ramp((5-y)/5)*ramp((y+.2)/2),z];
        },pawCoat);
      }
      const m = leg.mesh(fore ? "front paw" : "hind paw");
      // Continue the cuff over the pad in the same rings, turning the
      // nap around the sides. The exposed toe tips stay independent.
      const span=19,sections=(fore?9:10)*3+1;
      const shell=m.geometry.attributes.position;
      for(const [row,y,rx,rz] of [[3,13.1,18.6,24.7],[2,7.2,17.65,23.7],[1,2.8,13.8,18.2]]){
        for(let k=0;k<span;k++){
          const a=tau*(k/(span-1)-.25),x=rx*cos(a),z=12.6+rz*sin(a);
          const cleft=ramp((z-24)/10)*ramp((cos(.76*x)+.16)*1.14);
          shell.setXYZ((sections-1-row)*span+k,x,y-.65*cleft,z-2.6*cleft);
        }
      }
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
      const centreY=new Float32Array(sections),centreZ=new Float32Array(sections);
      const lineY=new Float32Array(sections),lineZ=new Float32Array(sections);
      const surface=new Float32Array(3*span*sections);
      const sleeve=attr.array.subarray(0,surface.length);
      const insideFold=Float32Array.from({length:span},(_,k)=>ramp(cos(tau*k/(span-1))));
      const paw = new T.Vector3();
      paws.push(paw);
      const foot=gait.feet[legs.length],mate=gait.feet[legs.length^1];
      // Round across the overlaps of instep, pad and digits. Compute
      // the fur envelope in sole space once, then roll it with the foot.
      const envelope=[];
      const coatShade=g.attributes.color;
      // Short hairs over the instep and toes share one pigment field.
      // Fade the baked crease where the foot and leg shells overlap.
      const merge=[];
      let shadeVersion=-1;
      for(let j=0;j<attr.count;j++){
        const x=attr.getX(j),y=attr.getY(j),z=attr.getZ(j);
        if(y>38)continue;
        const blend=ramp((32-y)/13)*ramp((38-z)/9);
        if(blend>.001){
          const shade=pawCoat(x,y,z).multiplyScalar(.97-.083*ramp((11-z)/18));
          merge.push(j,blend,shade.r,shade.g,shade.b);
        }
        const forward=ramp((z-8)/23),back=ramp((8-z)/16);
        if(y<4)continue;
        const w=ramp((38-y)/15)*ramp((y-4)/6)*(1-ramp((z-27)/12)*.93);
        if(w<.01)continue;
        const nx=x/16,ny=.14+.68*forward+.12*back-.77*ramp((14-y)/8);
        const nz=(z-10)/21-.95*ramp((12-z)/24)*back;
        const k=w/Math.hypot(nx,ny,nz);
        envelope.push(j,1-w,nx*k,ny*k,nz*k);
      }
      // Keep only the sole for the curved and slanted stones.
      const sole=[];
      for(let i=0;i<raw.length;i+=3){
        if(raw[i+1]<18)sole.push(raw[i]*.001,raw[i+1]*.001,(raw[i+2]-15)*.001);
      }
      foot.sole=new Float32Array(sole);
      legs.push((bob, lean) => {
        const {rise,reach,tip,sideShift:shift,yaw}=foot;
        if(shadeVersion!==coatShade.version){
          for(let i=0;i<merge.length;i+=5){
            const j=merge[i],mix=merge[i+1];
            for(let a=0;a<3;a++){
              const k=3*j+a;
              coatShade.array[k]+=(merge[i+2+a]-coatShade.array[k])*mix;
            }
          }
          coatShade.needsUpdate=true;
          shadeVersion=coatShade.version;
        }
        // The carpus folds on recovery. Tuck the toes under while they
        // clear the ground and unfold before contact, even on a step.
        const tuck=foot.planted?0:ramp(foot.recovery/.033)*ramp(1-abs(foot.swing-.40)/.37);
        const tilt=tip+(fore?.51:.21)*tuck;
        const rollCos=cos(tilt),rollSin=sin(tilt);
        // Roll about the toes as a unit, then turn the paw towards
        // its next foothold. A pair of shears elongates the pads as
        // they tuck under the wrist.
        const toePivot=11*ramp(tilt/.22);
        const rollUp=3*max(0,rollSin);
        const c=cos(yaw),s=sin(yaw);
        const contact=foot.planted?1:1-ramp(foot.swing*3);
        const gradeX=contact*foot.across,gradeZ=contact*foot.along;
        const balance=(fore ? spine[0]*6 : spine[1]*7)+lean*(fore?.97:.16)
          +gait.arc*(fore?7:4)+gait.bank*9+(fore?breast:rump);
        // The elbow folds backwards, while the hind hock retracts and
        // the stifle passes forward. Roll the toes only in the air.
        const flex=min(1,foot.recovery/.043);
        const roll=fore ? spine[0]*side : spine[1]*side;
        // Open the elbows as a pair through a tight turn. A fixed
        // interpolation from shoulder to toes can drive the two forearms
        // through one another even while their soles are well apart.
        const spread=side*(shift-mate.sideShift);
        const open=side*ramp((107-abs(reach-mate.reach))/66)
          *ramp(-spread/49)*(fore?11:8);
        // A sliding scapula extends the foreleg. The hind metatarsus
        // rolls forward under load and folds back as the toes lift.
        const pushOff=ramp((-reach-19)/109)*(1-.45*flex);
        const shoulderZ=(fore?-9:-2)+(fore ? .39 : .14)*reach-5*roll-body.rotation.y*m.position.x;
        const bladeLift=fore?6*spine[side<0?10:11]+12*flex:6*flex;
        const shoulderY=top+bob+bladeLift+gait.camber*m.position.x
          -sin(gait.pitch-.051*gait.transfer)*m.position.z-4*roll
          -(fore?11:8)*ramp((abs(reach)-43)/100);
        // Unfold the rear ankle as the planted foot trails the hips. Keeping
        // it vertical would drag the whole thigh away from the pelvis.
        // Draw the calcaneus back on recovery. The metatarsal shaft
        // rotates down, keeping the shin away from a horizontal fold.
        const heel=min(55,22+.17*reach+29*flex-20*pushOff);
        const hockZ=fore?reach+2:max(reach+1-heel,reach+47-foot.clearance);
        const hockY=fore?ankle+rise:16+rise+Math.sqrt(max(22**2,68**2-(reach+1-hockZ)**2));
        // Two-link solve in the sagittal plane, opposite bending direction
        // for elbow and stifle. Allow a soft extension at maximum reach.
        const dz=hockZ-shoulderZ,dy=shoulderY-hockY;
        const length=Math.max(1,Math.hypot(dz,dy));
        const upper=fore?85:89,lower=fore?118:77;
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
          const localZ=(tz-toePivot)*rollCos+(y-9)*rollSin+toePivot;
          const twistX=tx*(c-1)+s*localZ;
          const twistZ=localZ*c-tz-s*tx;
          const lateral=pad+hock*(fore?1:.84)+joint*.51+blade*.09;
          attr.array[i-1]=tx+balance*(1-lateral)+shift*lateral+toe*twistX+open*joint;
          const soleY=tx*gradeX+tz*gradeZ+(y-9)*(rollCos-1)-(tz-toePivot)*rollSin+rollUp;
          attr.array[i]=y+rise*pad+(hockY-ankle)*hock+kneeY*joint+(shoulderY-top)*blade+soleY*toe;
          attr.array[i+1]=raw[i+1]+reach*pad+(hockZ-(fore?2:-22))*hock+kneeZ*joint
            +(shoulderZ+(fore?9:0))*blade+toe*twistZ;
        }
        const P=attr.array;
        for(let j=0;j<sections;j++){
          const a=3*span*j;
          centreY[j]=(P[a+1]+P[a+28])*.5;
          centreZ[j]=(P[a+2]+P[a+29])*.5;
        }
        // Muscle and skin do not make a sharp hinge at the joint.
        // Round the moving centreline on both sides of the elbow, stifle,
        // hock and wrist, preserving the ankle and the planted toes.
        for(let j=0;j<sections;j++){
          const a=max(0,j-1),b=min(sections-1,j+1);
          const above=max(0,j-2),below=min(sections-1,j+2);
          const weight=ramp((raw[3*span*j+1]-27)/24);
          const core=.25*weight,outer=.166*weight;
          lineY[j]=centreY[j]+core*(centreY[a]+centreY[b]-2*centreY[j])
            +outer*(centreY[above]+centreY[below]-2*centreY[j]);
          lineZ[j]=centreZ[j]+core*(centreZ[a]+centreZ[b]-2*centreZ[j])
            +outer*(centreZ[above]+centreZ[below]-2*centreZ[j]);
        }
        for(let j=1;j<sections-1;j++){
          const index=3*span*j,height=raw[index+1];
          const weight=ramp((height-23)/19)*ramp((248-height)/55);
          if(!weight)continue;
          const above=j-1,below=j+1;
          const dy=lineY[above]-lineY[below],dz=lineZ[above]-lineZ[below];
          const slope=weight*(fore ? .94 : .96-.22*ramp((height-102)/52))*Math.atan2(dz,max(3,dy))
            +(1-weight)*ramp((63-height)/25)*tilt;
          const restZ=(raw[index+29]+raw[index+2])*.5;
          const a=cos(slope),b=sin(slope);
          const bulk=ramp((height-103)/58)*ramp((226-height)/46);
          // A shortening belly expands across the bone. Keep the tendon
          // narrow and carve the hollow behind a flexed wrist or hock.
          const gain=bulk*(.04*flex+.048*ramp((176-length)/49));
          // Slide the proximal mass under the flank. A slight hollow
          // behind the blade lets the longer coat bridge the armpit.
          const inset=(fore?3.2:5.4)*ramp((height-134)/69);
          const calf=ramp(1-abs(height-(fore?114:125))/74);
          const hollow=ramp(1-abs(height-(fore?54:89))/30);
          for(let i=index;i<index+span*3;i+=3){
            const extent=(raw[i+2]-restZ)*(1+gain*.66-.04*hollow);
            P[i]+=raw[i]*gain-side*inset;
            // The fleshy portion of the calf fills the inside of the
            // fold. Its lower end draws in towards the Achilles tendon.
            const inside=ramp(.5+(fore?1:-1)*extent/40);
            const web=inside*calf*(fore?5:7)*(1+.25*flex);
            P[i+1]=lineY[j]-b*extent+web;
            P[i+2]=lineZ[j]+a*extent+(fore ? .26 : -.5)*web;
          }
        }
        // A flexed joint shortens the inside surface more than the
        // outside. Spread that compression across adjacent rings so
        // the inner skin never hinges around a single row of vertices.
        const row=3*span;
        for(let pass=0;pass<(fore?5:8);pass++){
          surface.set(sleeve);
          for(let j=2;j<sections-1;j++){
            const index=j*row,h=raw[index+1];
            if(h<29)break;
            const w=.32*ramp((h-28)/19)*(pass<5?1:ramp(1-abs(h-80)/54));
            for(let i=index;i<index+row;i++){
              P[i]+=w*(surface[i-row]+surface[i+row]-2*surface[i]);
            }
          }
        }
        // Inside a folded elbow or stifle, keep the skin rings in bone
        // order. Split excess compression between neighbours instead of
        // letting an inside edge fold back through the previous section.
        for(let pass=0;pass<3;pass++){
          let adjusted=false;
          for(let k=3;k<sections-5;k++){
            const j=pass%2?sections-3-k:k;
            if(raw[row*(j+1)+1]<34)continue;
            const dy=lineY[j+1]-lineY[j],dz=lineZ[j+1]-lineZ[j];
            const scale=1/max(.1,dy*dy+dz*dz);
            for(let i=row*j+1;i<row*(j+1);i+=3){
              const stretch=((P[i+row]-P[i])*dy+(P[i+row+1]-P[i+1])*dz)*scale;
              if(stretch>=.22)continue;
              adjusted=true;
              const adjust=.5*(.22-stretch);
              P[i]-=dy*adjust;P[i+row]+=dy*adjust;
              P[i+1]-=dz*adjust;P[i+row+1]+=dz*adjust;
            }
          }
          if(!adjusted)break;
        }
        // A loose web spans the back of the stifle as the calf
        // approaches the thigh. Bridge across the fold instead of
        // letting those two inside surfaces roll through each other.
        if(!fore){
          const close=.67*ramp((bend-.075)/.213);
          const upper=8,lower=16; // mid-thigh to just above the hock
          for(let j=upper+1;j<lower;j++){
            const t=(j-upper)/(lower-upper);
            const curve=8*sin(PI*t);
            for(let k=0;k<span;k++){
              const mix=close*insideFold[k];
              if(!mix)continue;
              const a=upper*row+k*3,b=lower*row+k*3,i=j*row+k*3;
              P[i+1]+=mix*(P[a+1]*(1-t)+P[b+1]*t-P[i+1]);
              P[i+2]+=mix*(P[a+2]*(1-t)+P[b+2]*t+curve-P[i+2]);
            }
          }
        }
        attr.needsUpdate = true;
        g.computeVertexNormals();
        const normal=g.attributes.normal;
        // UVs split the back of each ring. Join the shading normals again
        // after bending so a moving highlight cannot reveal a seam.
        for(let i=0;i<span*sections;i+=span)joinNormal(normal,i,i+span-1);
        for(let i=0;i<envelope.length;i+=5){
          const j=envelope[i],retain=envelope[i+1],u=envelope[i+2];
          const v=envelope[i+3],w=envelope[i+4];
          const axial=w*rollCos+v*rollSin;
          const x=normal.getX(j)*retain+u*c+axial*s;
          const y=normal.getY(j)*retain+v*rollCos-w*rollSin;
          const z=normal.getZ(j)*retain+axial*c-u*s;
          const unit=1/Math.hypot(x,y,z);
          normal.setXYZ(j,x*unit,y*unit,z*unit);
        }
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
      const r = (19 - 6*t + tuft) * Math.sqrt(clamp((1 - t) * 16));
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
    // Raise the tail for balance as the paws negotiate the step.
    const lift=.35+.4*attention-.32*walking-.12*trot+curl+.24*gait.inspect+.19*gait.lip;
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
      const load=foot.planted ? 1 : 1-ramp(foot.recovery/.021);
      total+=load;
      side+=load*(foot.sideShift+foot.side*12);
    }
    return 26*Math.tanh(side/(48*max(1,total)));
  }
  let greetedAt,breast=0,rump=0,crouch=0,catchStep=0;
  // As the loaded paw moves under the sternum, its blade travels up
  // and back over the ribs. The opposite blade drops in recovery.
  function scapularLoad(foot){
    const support=foot.planted?1:1-ramp(foot.recovery/.025);
    const upright=1-ramp((abs(foot.reach+8)-8)/106);
    return gait.walking*(support*(.28+.85*upright)-.28);
  }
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
    crouch+=((12*turn+7*max(0,-gait.transfer)+5*trot+9*gait.inspect+6*gait.lip)-crouch)*smooth;
    const bob=gait.bob+.85*sin(2.7*t)-3.3*abs(gait.transfer)-crouch-7*catchStep;
    const attention = clamp(abs(interest) + abs(lookUp) * 2);
    const voice = still ? 0 : clamp(vocal);
    const greeting = still ? 0 : clamp(affection);
    // Time the first sniff and cheek press from this arrival rather
    // than resuming a periodic gesture at an arbitrary point.
    if(greeting<.025||still)greetedAt=undefined;
    else greetedAt??=t;
    const elapsed=greetedAt===undefined?0:t-greetedAt;
    const beat=greetedAt===undefined ? (t+(ginger?.46:2.8)+.23*sin(t*.67))%5.8
      : (elapsed+.08*sin(elapsed*1.17))%(ginger?6.4:7.15);
    const settle = greeting * (1 - .70 * walking);
    // Watch the route while moving. Look up in short glances, then
    // transfer attention to the visitor's hands, lower legs or the path.
    const glancePhase=(t+(ginger?1.79:3.23)+.28*sin(t*.93))%4.43;
    const glance=ramp(1-abs(glancePhase-1.12)/(.73+.26*settle));
    const alert=max(glance,voice,.48*ramp(1-abs(beat-.84)/.72));
    const arrival=greetedAt===undefined?0:ramp(1-abs(elapsed-.91)/.78);
    const focusUp=lookUp*max(.91*arrival,(.18+.65*alert)*(1-.52*walking));
    const sniffDown=settle*ramp(1-abs(beat-4.31)/1.07);
    const inspect=(1-settle)*ramp(1-abs(glancePhase-3.19)/.93);
    // Break eye contact briefly to judge the step. Keep the head
    // pointed down the route even when the visitor is off to one side.
    const survey=max(gait.inspect,.64*gait.lip)*(1-settle);
    const dip=.31*survey+.1*walking+.061*trot+(.175-.089*walking)*inspect+.46*sniffDown;
    const lift=focusUp*(1-.9*survey)-dip;
    const reach=walking*10-22*focusUp+9*survey+7*inspect+5*sniffDown+8*trot;
    // Close the eyes as the cheek presses toward the visitor. Roll the
    // shoulder after the head, then release and re-establish eye contact.
    const rub = settle * ramp(1 - abs(beat - 2.26) / 1.12);
    const shoulder = settle * ramp(1 - abs(beat - 2.61) / 1.32);
    const side = Math.tanh(interest * 3.6 + .56 * sin(.74 * t));
    const lean=side*shoulder*22;
    // The cheek leads. Let the breast follow, while the rear legs
    // stay under the haunches and the back rounds into the greeting.
    const arch=settle*ramp(1-abs(beat-2.74)/1.45);
    spine[0]=gait.front*.86;
    spine[1]=gait.back*.80;
    spine[2] = sin(t * 2.8);
    spine[6] = gait.blade;
    spine[7] = gait.pelvis;
    spine[8] = gait.arc+.38*side*arch;
    spine[9] = arch+.58*gait.lip;
    const pads=gait.feet;
    const response=reset?1:1-Math.exp(-dt*23);
    for(let i=0;i<2;i++){
      const target=scapularLoad(pads[i])+.28*side*pads[i].side*shoulder;
      spine[10+i]+=(target-spine[10+i])*response;
    }
    // Shorten the lower trunk while the stifle folds underneath.
    const gather=Math.tanh((pads[2].reach+pads[3].reach-pads[0].reach-pads[1].reach)/146);
    spine[12]+=(gait.walking*gather-spine[12])*(reset?1:1-Math.exp(-dt*15));
    jaw[0] = voice;
    vocalMouth.visible = voice > 0.016;
    mouthPosition[0] = voice;
    // Pivot around the spine rather than swinging the chest around a paw.
    const pitch=gait.pitch-.051*gait.transfer;
    const lateral=(breast+rump)*.5;
    const counter=(breast-rump)/264;
    body.position.set(210*sin(gait.camber)+lateral+lean*.55+1.6*(spine[0]+spine[1])-4*gait.bank,bob+210*(1-cos(pitch)),-210*sin(pitch));
    body.rotation.y=counter+.041*side*shoulder;
    body.rotation.x=pitch+.012*(spine[1]-spine[0]);
    body.rotation.z = gait.camber+.016 * sin(t * 1.2) + .011 * spine[0] - lean * .002-.058*gait.bank;
    face.position.set(
      2.6*walking*sin(step)+side*(rub*29+7*settle)+14*sin(interest)+20*gait.arc-104*counter,
      310-26*walking-bob*.61-31*survey-6*gait.transfer+3.2*sin(t*1.83)+37*focusUp+5*settle-21*shoulder-44*sniffDown-12*inspect-13*turn-9*trot,
      214+reach+rub*17-shoulder*10-11*(1-cos(interest)),
    );
    // Brief paired sniffs while the cat is standing beside a visitor.
    const sniff = (t + (ginger ? 1.7 : 4.1)) % 7.14;
    const snuffle = attention * (1 - walking) * ramp(1 - abs(sniff - 1) / .65) * sin(17 * sniff);
    face.position.z += snuffle * 3.4;
    const scan=.38*sin(1.5*t)+.32*Math.tanh(6*sin(2.28*t));
    const scent=still?0:.075*sin(t*2.8)+.67*snuffle+.23*attention+.45*voice-.58*rub;
    jaw[1]=fluff[0]=noseMotion[0]=whiskerMotion[1]=scent;
    whiskerMotion[0]=.42*snuffle+.13*sin(t*3.6)+.31*attention+.52*voice-.94*rub;
    face.rotation.set(
      -.005-.79*pitch+.038*sin(t*1.88)-lift-voice*.035+.15*shoulder+.055*snuffle,
      interest*(.83+.16*settle-.28*walking)*(1-.85*survey)-counter+.29*gait.arc*(1-attention)+.125*sin(t*1.03)*(1-attention*.75)-.68*side*rub,
      -.79*gait.camber+.044*gait.bank+.029 * sin(t * 1.54) - .061 * interest + .064 * ramp(1-abs((t%11)-6.9)/.91) - side * (.45 * rub + .062 * settle),
      "YXZ",
    );
    spine[3]=face.position.x-16*spine[8]-12*sin(face.rotation.y);
    spine[4]=face.position.y-309+6*arch+13*sin(face.rotation.x);
    spine[5]=face.position.z-214+12*(1-cos(face.rotation.y));
    // The visitor draws the gaze before the head has fully turned.
    // Use one focus point for both eyes and let the head accommodate the
    // wider angle, preventing the pupils from drifting into the canthi.
    inverseHead.copy(face.quaternion).invert();
    const aim=lift+.1*lookUp*alert-.035*inspect;
    const bearing=interest*(1-.85*survey)-counter;
    focus.set(sin(bearing)*cos(aim),sin(aim),cos(bearing)*cos(aim))
      .applyQuaternion(inverseHead);
    const depth=1650-790*attention-430*settle;
    const follow=.24+.72*attention;
    const u=.149*Math.tanh(focus.x*6.2)*follow+.035*scan;
    const v=.08*Math.tanh(focus.y*7.8)*follow+.012*cos(t*1.37);
    gaze.set(u*depth,v*depth,47+depth,.41*attention+.34*voice+.12*sin(.9*t));
    for (const [i, ear] of ears.entries()) {
      const delay = ginger ? 0.4 : 1.9;
      const twitch = ramp(1 - abs(((t + delay + i * 2.35) % 5.56) - 0.21) / 0.21);
      const earSide = i * 2 - 1;
      // Pin the nearer ear back during a cheek rub. The far ear
      // continues to track the visitor rather than mirroring the fold.
      const fold=rub*(.5+.5*earSide*side);
      ear.rotation.y = 0.088*earSide + 0.06 * sin(t * 1.4 + i) - interest * 0.36 + earSide*(.61*twitch+.27*fold);
      ear.rotation.x = -0.055 + 0.064 * sin(t * 2.1 + i) + lift * 0.35 - 0.18 * twitch -.43*fold;
      ear.rotation.z = -earSide * (0.097 + 0.048 * sin(t * 1.16 + i) + 0.23 * twitch + .095 * rub+.19*fold);
    }
    const blink = (t + (ginger ? 1 : 2) + .31 * sin(.91 * t)) % 5.19;
    const squint = ramp(1 - abs(blink - 3.42) / .68);
    const lid = ramp(1 - abs(blink - .19) / (blink < .19 ? .12 : .21));
    const slowBlink = settle * ramp(1 - abs(beat - 2.24) / (beat < 2.24 ? .81 : 1.13));
    // The resting upper lid shades the iris. Tracking opens the lids
    // slightly between blinks, while a full blink still seals the eye.
    const relaxed=.185+.038*sin(.91*t+.24)-.083*attention-.041*walking;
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
      if(!plume && (y>246 || y<14))continue;
      const length=plume?14:4.7+10*ankle+7*T.MathUtils.smoothstep(y,115,173);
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
