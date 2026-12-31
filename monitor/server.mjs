import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { scan, createRpc, parseAmount, parseFee } from './scanner.mjs';
import { readHistory } from './history.mjs';
import { readTriangleReview } from './triangle-review.mjs';
import { readOperationsReview } from './operations-review.mjs';
// Load the fixed archive adapters only when their review is requested.
// Missing evidence must not prevent the independent scanner/history service.
const readRouteEvidenceReview=async()=> (await import('./route-evidence-review.mjs')).readRouteEvidenceReview();

const assets = new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/research', ['index.html','text/html; charset=utf-8']],
  ['/operations', ['operations.html','text/html; charset=utf-8']],
  ['/operations.css', ['operations.css','text/css; charset=utf-8']],
  ['/operations.js', ['operations.js','text/javascript; charset=utf-8']],
  ['/app.js', ['app.js','text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css','text/css; charset=utf-8']],
]);
const port = Number(process.env.PORT || '3000');
export function makeServer({scanFn=scan, endpoint=process.env.BASE_RPC_URL, historyFn=readHistory, triangleReviewFn=readTriangleReview,operationsReviewFn=readOperationsReview,routeEvidenceReviewFn=readRouteEvidenceReview,rpcFactory=createRpc}={}) {
  let running=false, scanRpc=null;
  const server=createServer(async(req,res)=>{
    const send=(status,body,type='application/json; charset=utf-8')=>{
      res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'"});res.end(body);
    };
    try{
      const bound=server.address()?.port;
      const host=req.headers.host;
      if(!["127.0.0.1:"+bound,"localhost:"+bound].includes(host)) return send(403,JSON.stringify({error:'Local access only'}));
      if(req.method!=='GET')return send(405,JSON.stringify({error:'Read-only GET requests only'}));
      const url=new URL(req.url,'http://localhost');
      if(url.pathname==='/api/history'){
        if(url.search)return send(400,JSON.stringify({error:'Unexpected parameter'}));
        return send(200,JSON.stringify(await historyFn()));
      }
      if(url.pathname==='/api/operations-review'){
        if(req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))return send(403,JSON.stringify({error:'Cross-origin access refused'}));
        if(url.search)return send(400,JSON.stringify({error:'Unexpected parameter'}));
        try{return send(200,JSON.stringify(await operationsReviewFn()));}
        catch{return send(503,JSON.stringify({error:'Historical operations review unavailable'}));}
      }
      if(url.pathname==='/api/route-evidence-review'){
        if(req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))return send(403,JSON.stringify({error:'Cross-origin access refused'}));
        if(url.search)return send(400,JSON.stringify({error:'Unexpected parameter'}));
        try{return send(200,JSON.stringify(await routeEvidenceReviewFn()));}
        catch{return send(503,JSON.stringify({error:'Fixed route evidence review unavailable'}));}
      }
      if(url.pathname==='/api/triangle-review'){
        if(req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))return send(403,JSON.stringify({error:'Cross-origin access refused'}));
        if(url.search)return send(400,JSON.stringify({error:'Unexpected parameter'}));
        try{return send(200,JSON.stringify(await triangleReviewFn()));}
        catch{return send(503,JSON.stringify({error:'Historical triangle review unavailable'}));}
      }
      if(url.pathname==='/api/scan'){
        if(req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))return send(403,JSON.stringify({error:'Cross-origin access refused'}));
        if(running)return send(429,JSON.stringify({error:'A scan is already running. Try again shortly.'}));
        const keys=['amount','loanFeeBps','gasUsdc'];
        if([...url.searchParams.keys()].some(k=>!keys.includes(k)||url.searchParams.getAll(k).length!==1))return send(400,JSON.stringify({error:'Unexpected parameter'}));
        const amount=url.searchParams.get('amount')??'1000', loanFeeBps=url.searchParams.get('loanFeeBps'), gasUsdc=url.searchParams.get('gasUsdc');
        try {parseAmount(amount);parseFee(loanFeeBps);if(gasUsdc!==null&&gasUsdc!=='')parseAmount(gasUsdc,'gas reserve',true);}catch(e){return send(400,JSON.stringify({error:e.message}));}
        running=true;
        try{
          // Keep the same process-lifetime transport circuit; a fresh button
          // click must not reset a provider rate-limit stop.
          if(scanRpc===null)scanRpc=rpcFactory(endpoint);
          const output=await scanFn({amount,loanFeeBps,gasUsdc,rpc:scanRpc});
          return send(200,JSON.stringify(output));
        }catch(e){return send(502,JSON.stringify({error:e.message||'Scan unavailable'}));}
        finally{running=false;}
      }
      const asset=assets.get(url.pathname);
      if(!asset)return send(404,JSON.stringify({error:'Not found'}));
      return send(200,await readFile(new URL('./public/'+asset[0],import.meta.url)),asset[1]);
    }catch{return send(500,JSON.stringify({error:'Local server error'}));}
  });
  return server;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('PORT must be 1024–65535');
  makeServer().listen(port,'127.0.0.1',()=>console.log(`Flash-loan operations console: http://127.0.0.1:${port}/operations (read-only; no wallet)
Research monitor: http://127.0.0.1:${port}/research`));
}
