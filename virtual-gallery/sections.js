// Section numbers are stored in the room name, so older backups and the
// existing public room URL format need no migration or private metadata.
const suffix=/ · 第([2-9]|[1-9]\d+)區$/;
export const wing=name=>String(name??"").replace(suffix,"");
export const sectionNumber=name=>Number(suffix.exec(name)?.[1] || 1);
export const sectionName=(name,n)=>wing(name)+(n>1?" · 第"+n+"區":"");
export function relatedSections(names,room) {
  const base=wing(room);
  return [...new Set(names)].filter(n=>wing(n)===base).sort((a,b)=>sectionNumber(a)-sectionNumber(b));
}
