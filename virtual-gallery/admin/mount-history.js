import {mountFields} from "../mount-fields.js?v=touch100";

const fields=[...mountFields,"autoMount"];
const sessions=new WeakMap();
const limit=50;

// Keep actual overrides, not computed defaults. Missing means "follow the
// collection", whereas an explicit null can suppress a collection setting.
function snapshot(source){
  const values={};
  for(const key of fields)if(Object.hasOwn(source,key))values[key]=source[key];
  return values;
}
const equal=(a,b)=>fields.every(key=>Object.hasOwn(a,key)===Object.hasOwn(b,key) && Object.is(a[key],b[key]));

export function mountHistory(scope,id,overrides){
  let works=sessions.get(scope);
  if(!works)sessions.set(scope,works=new Map());
  if(!works.has(id))works.set(id,{past:[],future:[]});
  const {past,future}=works.get(id);

  function read(){
    const values=snapshot(overrides());
    // An external mount edit (e.g. a draft merge) invalidates the chain.
    // Changes to lighting, placement, size and review status do not.
    const expected=past.at(-1)?.after ?? future.at(-1)?.before;
    if(expected && !equal(expected,values))past.length=future.length=0;
    return values;
  }
  function record(before,gesture){
    const after=snapshot(overrides());
    if(equal(before,after))return;
    const last=past.at(-1);
    if(gesture && last?.gesture===gesture && !future.length){
      last.after=after;
      if(equal(last.before,after))past.pop();
    }else{
      past.push({before,after,gesture});
      if(past.length>limit)past.shift();
    }
    future.length=0;
  }
  function move(redo){
    const current=read();
    const step=(redo ? future : past).pop();
    if(!step)return;
    step.gesture=null;
    (redo ? past : future).push(step);
    const target=redo ? step.after : step.before;
    const delta={},inherited=[];
    for(const key of fields){
      if(!Object.hasOwn(target,key)){
        if(Object.hasOwn(current,key))inherited.push(key);
      }else if(!Object.hasOwn(current,key) || !Object.is(current[key],target[key])){
        delta[key]=target[key];
      }
    }
    return {target,delta,inherited};
  }
  function counts(){
    read();
    return [past.length,future.length];
  }
  return {read,record,move,counts};
}
