const assets=new Set(['/index.html','/app.js','/style.css','/sw.js','/sync-core.js','/sync-transport.js','/install-v3.js','/manifest.webmanifest','/icon.svg','/icon-192.png','/icon-512.png']);
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
 if(url.pathname==='/health')return Response.json({ok:true,app:'passvault',version:'3.0-beta'});
 if(url.pathname==='/')url.pathname='/index.html';
 if(!assets.has(url.pathname))return new Response('Not found',{status:404});
 const response=await env.ASSETS.fetch(new Request(url,request));
 const headers=new Headers(response.headers);
 headers.set('X-Content-Type-Options','nosniff');headers.set('X-Frame-Options','DENY');headers.set('Referrer-Policy','no-referrer');headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');headers.set('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'");headers.set('Cache-Control','no-cache');
 return new Response(response.body,{status:response.status,headers});
}};