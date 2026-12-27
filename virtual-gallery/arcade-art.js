// A distant view through an open bay uses the tiny images in the existing
// public wall response. Never request originals or video for a sightline.
import {wallThumbnail} from "./visitor-catalogue.js?v=pass190";
import {galleryPassage,passageLength} from "./gallery-passage.js?v=walk120";
import {mountSpec} from "./mount-spec.js?v=touch100";
import {workPoint} from "./space-model.js?v=museum98";

export function arcadeArt(T,group,doors,invalidate,omitDoor){
  const installed=new Map();
  function remove(door){
    const slot=installed.get(door);
    if(!slot)return;
    installed.delete(door);
    for(const mesh of slot.items){
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.map.dispose();
      mesh.material.dispose();
    }
  }
  function display(door,slot,show){
    if(installed.get(door)!==slot || !show?.works)return;
    slot.show=show;
    const works=show.works.filter(w=>w.room===door.room);
    if(!works.length)return;
    // Preserve thumbnail identity: wallThumbnail is keyed by the work.
    const space=show.spaces?.[door.room];
    const passage=galleryPassage(space ? [{...works[0],space},...works.slice(1)] : works);
    const {size,side}=passage;
    const end=door.bounds.right-door.bounds.left;
    const rear=side>0?0:2;
    const views=[];
    for(const work of works){
      const wall=work.wall||0;
      if(work.type!=="圖片" || wall===(rear+2)%4)continue;
      const src=wallThumbnail(work)||work.preview;
      if(!src || src.length>36*1024 || !/^data:image\/(webp|jpeg|png);base64,/i.test(src))continue;
      const local=workPoint(work,size,0);
      const right=side*(local.x-passage.x);
      const forward=passageLength+size.depth-side*local.z;
      const yaw=(-door.side+wall-rear)*Math.PI/2;
      const z=door.z+door.side*right;
      const spec=mountSpec(work);
      // Side-wall centres lie on the boundary. A quarter-turn can shift
      // them by a few floating-point units, especially in long rooms.
      if(z<door.bounds.north-1e-6 || z>door.bounds.south+1e-6 ||
         forward>end+.01 || forward<passageLength-1e-6)continue;
      const score=Math.abs(right)/forward;
      views.push({work,spec,src,forward,z,yaw,score});
    }
    // Only a small cone is visible past both reveals. Keep the closest
    // sightlines when a wall contains a large collection.
    views.sort((a,b)=>a.score-b.score);
    for(const {work,spec,src,forward,z,yaw} of views.slice(0,8)){
      const img=new Image();
      img.onload=()=>{
        if(installed.get(door)!==slot)return;
        const {width,height,w,h,left,top,frameWidth}=spec;
        const canvas=document.createElement("canvas"),scale=224/Math.max(width,height);
        canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
        const g=canvas.getContext("2d");
        g.scale(canvas.width/width,canvas.height/height);
        g.fillStyle=spec.frameColor;
        g.fillRect(0,0,width,height);
        g.fillStyle=spec.isScroll?spec.silkColor:spec.matColor;
        g.fillRect(frameWidth,frameWidth,width-2*frameWidth,height-2*frameWidth);
        g.drawImage(img,-left-w/2,top-h/2,w,h);
        const map=new T.CanvasTexture(canvas);
        map.colorSpace=T.SRGBColorSpace;
        const mesh=new T.Mesh(new T.PlaneGeometry(width,height),
          new T.MeshBasicMaterial({map,color:0xeae2d8,toneMapped:false}));
        mesh.name="arcade-artwork";
        mesh.position.set(door.x+door.side*forward,work.y||1.6,z);
        mesh.rotation.y=yaw;
        mesh.rotateZ((work.rotate||0)*Math.PI/180);
        mesh.translateZ(.055);
        mesh.translateX((spec.left+spec.right)/2);
        mesh.translateY((spec.top+spec.bottom)/2);
        group.add(mesh);slot.items.push(mesh);
        invalidate?.();
      };
      img.src=src;
    }
  }
  let lastZ=Infinity,lastSource;
  return {
    update(z,source){
      if(!source || (lastSource===source && Math.abs(z-lastZ)<1))return;
      lastZ=z;lastSource=source;
      for(const door of doors){
        if(door===omitDoor || door.cinema)continue;
        const prior=installed.get(door);
        // Allow a short turn back without freeing and decoding the same
        // thumbnails on every crossing of the preload boundary.
        if(Math.abs(z-door.z)>(prior?12:10)){remove(door);continue;}
        const wall=source(door.showId);
        // A prepared response becomes the active show on first entry.
        // Both refer to the same content; keep the existing textures.
        if(prior && (prior.wall===wall || (wall && prior.show===wall)))continue;
        remove(door);
        if(!wall)continue;
        const slot={wall,items:[]};
        installed.set(door,slot);
        Promise.resolve(wall).then(data=>display(door,slot,data?.show||data));
      }
    },
    refresh(){lastZ=Infinity;},
    dispose(){for(const door of installed.keys())remove(door);}
  };
}
