// Static review guard, not a sandbox or security audit. Only literal ESM
// dependencies of reviewed runtime entry points are allowed; new edges
// require an intentional policy review. Research modules remain separate.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {createHash} from 'node:crypto';
const ROOT=fileURLToPath(new URL('.',import.meta.url));
const candidate=['candidate-gate.mjs','candidate-head-policy.mjs'];
const scanner=['scanner.mjs','candidate-head-policy.mjs'];
const triangle=[...candidate,'loan-availability.mjs','market-matrix.mjs','scanner.mjs','triangle-assets.mjs','triangle-candidate-gate.mjs','triangle-profile.mjs','venues/core.mjs','venues/pancake.mjs','venues/slipstream.mjs','venues/sushi.mjs','venues/uniswap-v2.mjs'];
export const RUNTIME_BOUNDARIES=Object.freeze({
 'scanner.mjs':Object.freeze(scanner),
 'watch.mjs':Object.freeze([...scanner,'history.mjs','watch.mjs']),
 'candidate-gate.mjs':Object.freeze(candidate),
 'triangle-candidate-gate.mjs':Object.freeze(triangle),
 'server.mjs':Object.freeze([...triangle,'additional-archive-budget.mjs','bounded-reads.mjs','canonical-head-sample.mjs','event-quote-freshness.mjs','event-route-envelope.mjs','history.mjs','operations-research-progress.mjs','operations-review.mjs','paper-monitor-budget.mjs','route-archive-envelope.mjs','route-evidence-review.mjs','route-evidence.mjs','server.mjs','size-holdout.mjs','triangle-analysis.mjs','triangle-review.mjs','triangle-six-family-analysis.mjs','weth-depth-size-ceiling.mjs','v4-identity-observation.mjs','v4-identity-state.mjs','v3-local-quote.mjs','header-log-bloom.mjs','v4-quoter-identity.mjs','v4-quote-study.mjs','v4-quote-study-observation.mjs','v4-event-census.mjs','v4-event-decoder.mjs','aero-token-registry-observation.mjs'])
});
const forbiddenExternal=new Set(['node:child_process','child_process','node:vm','vm']);
const reviewedExternal=new Set(['ethers','https-proxy-agent','node:crypto','node:fs','node:fs/promises','node:http','node:path','node:perf_hooks','node:url','node:util','node:zlib','ws']);
const forbiddenRpc=new Set(['eth_sendTransaction','eth_sendRawTransaction','eth_sign','eth_signTransaction','personal_sign','personal_unlockAccount','personal_sendTransaction','wallet_sendCalls','eth_sendUserOperation']);
const forbiddenNamedImports=new Set(['Wallet','HDNodeWallet','JsonRpcSigner','ContractFactory','SigningKey','BrowserProvider']);
const forbiddenCalls=new Set(['sendTransaction','signTransaction','signMessage','signTypedData','_signTypedData','broadcastTransaction','getSigner','sendRawTransaction']);
const pjoin=p=>p.split(path.sep).join('/');
const ensure=(x,r)=>{if(!x)throw Error(r);};
function inspect(source,file){
 const syntax=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 const dependencies=[],violations=[];
 // The frozen, independently reviewed header module defines a private
 // assertion function named require, not Node's module loader. The digest
 // prevents this narrow exception from following edited or unrelated source.
 const frozenHeaderAssertion=file==='header-log-bloom.mjs'&&createHash('sha256').update(source).digest('hex')==='35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5';
 const fail=(code,n)=>violations.push({code,line:syntax.getLineAndCharacterOfPosition(n.getStart(syntax)).line+1});
 function dependency(n){if(ts.isStringLiteral(n))dependencies.push(n.text);else fail('computed_dependency',n);}
 function walk(n){
  if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier){
   dependency(n.moduleSpecifier);
   if(ts.isImportDeclaration(n)&&n.moduleSpecifier.text==='ethers'&&n.importClause?.namedBindings&&ts.isNamedImports(n.importClause.namedBindings))
    for(const item of n.importClause.namedBindings.elements)if(forbiddenNamedImports.has((item.propertyName||item.name).text))fail('signing_import',item);
  }
  if(ts.isCallExpression(n)){
   if(n.expression.kind===ts.SyntaxKind.ImportKeyword||ts.isIdentifier(n.expression)&&n.expression.text==='require'&&!frozenHeaderAssertion){
    if(n.arguments.length===1&&ts.isStringLiteral(n.arguments[0]))dependency(n.arguments[0]);else fail('computed_dependency',n);
   }
   if(ts.isPropertyAccessExpression(n.expression)&&forbiddenCalls.has(n.expression.name.text))fail('signing_or_broadcast_call',n);
  }
  if(ts.isNewExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&forbiddenNamedImports.has(n.expression.name.text))fail('signing_constructor',n);
  if((ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))&&forbiddenRpc.has(n.text))fail('write_rpc_literal',n);
  ts.forEachChild(n,walk);
 }
 walk(syntax);return {dependencies,violations};
}
export function auditRuntimeBoundaries({read=rel=>fs.readFileSync(path.join(ROOT,rel),'utf8'),boundaries=RUNTIME_BOUNDARIES}={}){
 const rows=[],violations=[];
 for(const [root,approved] of Object.entries(boundaries)){
  const allow=new Set(approved),visited=new Set(),stack=[root],issues=[];
  while(stack.length){
   const rel=stack.pop();if(visited.has(rel))continue;visited.add(rel);
   if(!allow.has(rel)){issues.push({file:rel,code:'unreviewed_runtime_dependency'});continue;}
   let m;try{m=inspect(read(rel),rel);}catch{issues.push({file:rel,code:'runtime_source_unavailable'});continue;}
   for(const x of m.violations)issues.push({file:rel,...x});
   for(const ref of m.dependencies){
    if(forbiddenExternal.has(ref)){issues.push({file:rel,code:'forbidden_external_dependency'});continue;}
    if(ref.startsWith('.')){
     const dest=pjoin(path.normalize(path.join(path.dirname(rel),ref)));
     if(dest.startsWith('../')||path.isAbsolute(dest)||!dest.endsWith('.mjs'))issues.push({file:rel,code:'unreviewed_runtime_path'});
     else stack.push(dest);
    }else if(ref.startsWith('/')||ref.startsWith('file:'))issues.push({file:rel,code:'unreviewed_runtime_path'});
    else if(!reviewedExternal.has(ref))issues.push({file:rel,code:'unreviewed_external_dependency'});
   }
  }
  rows.push({entrypoint:root,reviewedModules:approved.length,observedModules:visited.size,modules:[...visited].sort(),status:issues.length?'unreviewed':'within_reviewed_boundary'});
  violations.push(...issues.map(v=>({entrypoint:root,...v})));
 }
 return {schemaVersion:1,status:violations.length?'unreviewed':'within_reviewed_static_boundaries',rows,violations,
  notice:'Static literal import and selected signing/write-method checks only. Not dynamic behavior, invocation, security certification or proof of absence of unsafe code.',executable:false};
}
export function requireReviewBoundary(result=auditRuntimeBoundaries()){ensure(result.status==='within_reviewed_static_boundaries','runtime_architecture_review_required');return result;}
