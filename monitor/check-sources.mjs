// Existing monitor JavaScript syntax checks, expanded automatically to
// new source and test modules instead of a growing hand-maintained list.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {auditRuntimeBoundaries} from './architecture-policy.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const ignored=new Set(['node_modules','.git','cache','artifacts']);
const paths=[];
function walk(dir){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  if(ignored.has(entry.name))continue;
  const p=path.join(dir,entry.name);
  if(entry.isSymbolicLink())throw Error('unexpected_source_symlink:'+path.relative(root,p));
  if(entry.isDirectory())walk(p);
  else if(entry.isFile()&&/\.(?:mjs|js)$/.test(entry.name))paths.push(p);
 }
}
walk(root);
for(const file of paths.sort()){
 const r=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});
 if(r.error||r.status!==0){console.error('Source syntax check failed:',path.relative(root,file));process.exitCode=1;break;}
}
if(!process.exitCode){
 const a=auditRuntimeBoundaries();
 if(a.violations.length){console.error(JSON.stringify(a.violations));process.exitCode=1;}
 else console.log('Checked '+paths.length+' monitor source/test files and '+a.rows.length+' runtime dependency boundaries.');
}
