import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
// Inclui no aviso offline as licenças da versão efetivamente distribuída.
const notices = [
  "direitos.txt",
  "terceiros.txt",
  "outfit-OFL.txt",
  "montserrat-OFL.txt",
].map((name) => readFileSync("dist/" + name, "utf8").trimEnd());
writeFileSync("dist/direitos.txt", notices.join("\n\n") + "\n");

const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && !["sw.js", "index.html"].includes(f.name))
  .map((f) =>
    ("/" + f.parentPath.slice(4) + "/" + f.name)
      .replaceAll("\\", "/")
      .replace(/^\/+/, "/"),
  );
files.push("/");
const manifest = files.map((p) =>
  readFileSync("dist" + (p === "/" ? "/index.html" : p)),
);
const key =
  "dc-v2-" +
  createHash("sha256")
    .update(Buffer.concat(manifest))
    .digest("hex")
    .slice(0, 16);
const worker = `
const name=${JSON.stringify(key)},files=${JSON.stringify(files)};
// Só ativa a nova versão quando todas as imagens, scripts e faixas estiverem salvos.
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    await cache.addAll(files.map(p => new Request(p, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dc-v2-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if (e.request.method !== 'GET' || url.origin !== location.origin) return;
 // A próxima abertura consulta o servidor. Partidas já abertas continuam intactas.
 if (e.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
   e.respondWith((async () => {
     try {
       const response = await fetch(e.request, {cache:'no-store'});
       if (response.ok) return response;
     } catch { /* Sem rede, usar a versão instalada. */ }
     return (await (await caches.open(name)).match('/')) || Response.error();
   })());
   return;
 }
 if (!files.includes(url.pathname)) return;
 e.respondWith(caches.open(name).then(cache=>cache.match(url.pathname)).then(async hit=>{
   if(!hit)return fetch(e.request);
   const range=e.request.headers.get("range");
   if(!range||!url.pathname.startsWith("/audio/"))return hit;
   const match=/^bytes=([0-9]*)-([0-9]*)$/.exec(range);
   if(!match)return hit;
   const data=await hit.arrayBuffer(),size=data.byteLength;
   const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
   const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
   if(start>end)return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
   return new Response(data.slice(start,end+1),{status:206,headers:{"Content-Type":"audio/mpeg","Content-Range":"bytes "+start+"-"+end+"/"+size,"Content-Length":String(end-start+1),"Accept-Ranges":"bytes"}});
 }));
});`;
writeFileSync("dist/sw.js", worker);
