// node tools/build-three.mjs [--check]  (three 0.187.0, esbuild 0.28.2)
// Preserve both module URLs, class names, license and the full public API.
// The visitor, studio, workers and inspection tools share the same Three.
import {createRequire} from "node:module";
import {readFile,writeFile} from "node:fs/promises";
import {transform,version} from "esbuild";
import {createHash} from "node:crypto";
import {dirname,join} from "node:path";
import assert from "node:assert/strict";

const source=dirname(createRequire(import.meta.url).resolve("three"));
assert.equal(version,"0.28.2");
const hashes={
  "three.core.js":"613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578",
  "three.module.js":"104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341"
};
for(const [file,sha] of Object.entries(hashes)){
  const data=await readFile(join(source,file),"utf8");
  assert.equal(createHash("sha256").update(data).digest("hex"),sha,"Use three@0.187.0");
  const {code}=await transform(data,{target:"es2020",keepNames:true,supported:{"template-literal":false},charset:"utf8",minify:true,legalComments:"inline"});
  assert(code.includes("Three.js Authors")&&code.includes("SPDX-License-Identifier: MIT"));
  const output=new URL("../vendor/"+file,import.meta.url);
  if(process.argv.includes("--check")){
    assert(await readFile(output,"utf8")===code,file+" is stale");
  }else await writeFile(output,code);
  console.log(file,Buffer.byteLength(data),"->",Buffer.byteLength(code));
}
