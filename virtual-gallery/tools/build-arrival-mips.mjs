// Run from virtual-gallery after changing museum finishes. ImageMagick 7.
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFile,writeFile} from "node:fs/promises";
const source=await readFile(new URL("../arrival-mips.js",import.meta.url));
const {tiles}=await import("data:text/javascript;base64,"+source.toString("base64"));
const cwd=fileURLToPath(new URL("../materials/",import.meta.url));
const strip=["garden-canopy.webp","-resize","512x256!"];
for(let row=0;row<tiles.length;row+=8){
  strip.push("(",...tiles.slice(row,row+8).map(f=>f+".webp"),"-resize","64x64!","+append",")");
}
strip.push("(","sky-cloud-atlas.webp","-resize","512x256!",")");
execFileSync("magick",[...strip,"-append","-strip","-quality","81","arrival-mips.webp"],{cwd});

// The emergency level is a 16:1 box filter over the same square tiles.
// Store raw RGB so it is usable synchronously, even with the decoder busy.
const rgb=execFileSync("magick",["arrival-mips.webp","-filter","Box","-resize","32x52!","-depth","8","rgb:-"],{cwd});
if(rgb.length!==32*52*3 || tiles.length!==40)throw Error("Check the dimensions of the arrival atlas");
const updated=source.toString().replace(/const firstRGB="[^"]*";/,'const firstRGB="'+rgb.toString("base64")+'";');
await writeFile(new URL("../arrival-mips.js",import.meta.url),updated);
