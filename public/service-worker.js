// O atalho precisa de internet para mostrar os selos reais.
// Não armazenar no cache dados de clientes, tokens, APIs ou painel administrativo.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||request.mode!=='navigate'||url.pathname!=='/')return;
 event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>new Response(
 '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cartão fidelidade</title><style>body{font:16px system-ui,sans-serif;margin:0;padding:40px 24px;background:#f5f5f2;color:#171717}main{max-width:420px;margin:60px auto}a{display:inline-block;padding:13px 20px;border-radius:12px;background:#ffd600;color:#171717;text-decoration:none;font-weight:700}</style><main><h1>Você está sem internet</h1><p>Conecte-se para consultar seu cartão atualizado.</p><a href="/">Tentar novamente</a></main></html>',
 {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
