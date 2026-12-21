const defaults = {
  businessName: "Meu estabelecimento", logo: "", icon192: "", icon512: "", goal: 10,
  rewardName: "Sua recompensa", rewardImage: "", rewardStatus: "active",
  productTitle: "Compre, acumule e ganhe!", productDescription: "A cada compra válida, ganhe um selo. Complete seu cartão e resgate a recompensa no estabelecimento.", productStatus: "active",
  address: "", whatsapp: "", contactStatus: "active",
  background: "#F7F7F4", foreground: "#171717", card: "#191919",
  cardText: "#FFFFFF", button: "#FFD600", buttonText: "#181818",
  stamp: "#FFD600", font: "system"
};
export { defaults };
const MAX_BODY = 1600000;
const enc = new TextEncoder();
const now = () => Math.floor(Date.now()/1000);
const random = (n=32) => Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const hash = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
async function passwordHash(p,salt) {
  const key=await crypto.subtle.importKey("raw",enc.encode(p),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:100000,hash:"SHA-256"},key,256);
  return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,"0")).join("");
}
function equal(a,b) {
  if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;
  let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;
}
class ApiError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(s,m)=>{throw new ApiError(s,m)};
const json=(v,status=200,cookie)=>new Response(JSON.stringify(v),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...(cookie?{"Set-Cookie":cookie}:{})}});
const cookies=req=>Object.fromEntries((req.headers.get("Cookie")||"").split(";").map(x=>x.trim().split("=")).filter(x=>x.length===2));
const cookie=(req,name,value,age)=>name+"="+value+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+age+(new URL(req.url).protocol==="https:"?"; Secure":"");
const str=(v,max=200)=>typeof v==="string"?v.trim().slice(0,max):"";
const validName=v=>{const s=str(v,100);if(s.length<2)fail(400,"Informe um nome válido.");return s;};
function phone(v,optional=false){let s=str(v,45).replace(/\D/g,"");if(!s&&optional)return "";if(s.length===10||s.length===11)s="55"+s;if(s.length<10||s.length>15)fail(400,"Informe um WhatsApp válido com DDD.");return s;}
function img(v){if(!v)return "";if(typeof v!=="string"||v.length>350000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v))fail(400,"Imagem inválida ou grande demais. Use JPG, PNG ou WebP.");return v;}
const color=(v,f)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:f;
const status=v=>["active","archived","trash"].includes(v)?v:"active";
async function body(req){const raw=await req.text();if(raw.length>MAX_BODY)fail(413,"Arquivo muito grande.");try{const b=JSON.parse(raw||"{}");if(!b||Array.isArray(b)||typeof b!=="object")throw 0;return b;}catch{fail(400,"Dados inválidos.");}}
async function settings(db){const row=await db.prepare("SELECT data FROM config WHERE id=1").first();return {...defaults,...(row?JSON.parse(row.data):{})};}
function publicSettings(s){const p={...s};delete p.icon192;delete p.icon512;if(p.rewardStatus!=="active"){p.rewardName="Recompensa";p.rewardImage="";}if(p.productStatus!=="active"){p.productTitle="";p.productDescription="";}if(p.contactStatus!=="active"){p.address="";p.whatsapp="";}return p;}
function normalizeConfig(b){
  const s={...defaults};s.businessName=validName(b.businessName);s.logo=img(b.logo);s.icon192=img(b.icon192);s.icon512=img(b.icon512);
  s.goal=Number(b.goal);if(!Number.isInteger(s.goal)||s.goal<2||s.goal>30)fail(400,"Escolha entre 2 e 30 selos.");
  s.rewardName=str(b.rewardName,120);s.rewardImage=img(b.rewardImage);s.rewardStatus=status(b.rewardStatus);
  s.productTitle=str(b.productTitle,120);s.productDescription=str(b.productDescription,1500);s.productStatus=status(b.productStatus);
  s.address=str(b.address,300);s.whatsapp=phone(b.whatsapp,true);s.contactStatus=status(b.contactStatus);
  for(const key of ["background","foreground","card","cardText","button","buttonText","stamp"])s[key]=color(b[key],defaults[key]);
  s.font=["system","rounded","serif","mono","classic","compact"].includes(b.font)?b.font:"system";
  return s;
}
async function rate(db,key,max=8,seconds=900){
  const t=now();
  const row=await db.prepare("INSERT INTO login_limits(key,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN expires_at<=? THEN 1 ELSE attempts+1 END, expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING attempts").bind(key,t+seconds,t,t).first();
  if(row.attempts>max)fail(429,"Muitas tentativas. Aguarde alguns minutos.");
  if(Math.random()<0.015)await db.prepare("DELETE FROM login_limits WHERE expires_at<=?").bind(t).run();
}
async function requireAdmin(req,db,allowChange=false){
  const token=cookies(req).vf_admin;
  if(!token)fail(401,"Faça login como administrador.");
  const session=await db.prepare("SELECT token_hash FROM admin_sessions WHERE token_hash=? AND expires_at>?").bind(await hash(token),now()).first();
  if(!session)fail(401,"Sessão expirada. Entre novamente.");
  const a=await db.prepare("SELECT * FROM admin WHERE id=1").first();
  if(!a)fail(401,"Faça login novamente.");
  if(a.must_change&&!allowChange)fail(403,"Altere a senha inicial antes de continuar.");
  return a;
}
const safeAdmin=a=> a?{username:a.username,displayName:a.display_name,avatar:a.avatar,mustChange:!!a.must_change}:null;
const viewCustomer=c=>c?{id:c.id,name:c.name,points:c.points,redemptions:c.redemptions,status:c.status}:null;
async function currentCustomer(req,db){
  const t=cookies(req).vf_customer;if(!t||!(/^[a-f0-9]{64}$/.test(t)))return null;
  return db.prepare("SELECT * FROM customers WHERE token_hash=? AND status='active'").bind(await hash(t)).first();
}
async function newCustomer(db,b){
  const name=validName(b.name),p=phone(b.phone),t=random();
  const existing=await db.prepare("SELECT id FROM customers WHERE phone=?").bind(p).first();
  if(existing)fail(409,"Já existe um cadastro para este WhatsApp. Use seu código de acesso ou peça ajuda ao estabelecimento.");
  const id=crypto.randomUUID();
  try{await db.prepare("INSERT INTO customers(id,name,phone,token_hash) VALUES(?,?,?,?)").bind(id,name,p,await hash(t)).run();}
  catch(e){if(String(e).includes("UNIQUE"))fail(409,"Este WhatsApp já possui cadastro.");throw e;}
  return {id,name,phone:p,points:0,redemptions:0,status:"active",token:t};
}
const customerColumns="id,name,phone,points,redemptions,status,previous_status,created_at,updated_at";
async function api(req,env,url){
  const db=env.DB;if(!db)fail(503,"Banco D1 não configurado.");
  const path=url.pathname,method=req.method;
  if(!["GET","HEAD"].includes(method)){
    const origin=req.headers.get("Origin");if(origin!==url.origin)fail(403,"Origem não autorizada.");
    if(!(req.headers.get("Content-Type")||"").includes("application/json"))fail(415,"Formato de dados inválido.");
  }
  const ip=await hash(req.headers.get("CF-Connecting-IP")||"local");
  if(path==="/api/public"&&method==="GET")return json({settings:publicSettings(await settings(db)),customer:viewCustomer(await currentCustomer(req,db))});
  if(path==="/api/customer/register"&&method==="POST"){
    await rate(db,"register:"+ip,15,900);const c=await newCustomer(db,await body(req));
    return json({customer:viewCustomer(c)},201,cookie(req,"vf_customer",c.token,31536000));
  }
  if(path==="/api/customer/access"&&method==="POST"){
    await rate(db,"access:"+ip,15,900);const b=await body(req);const code=str(b.code,80).toLowerCase();
    if(!/^[a-f0-9]{64}$/.test(code))fail(400,"Código de acesso inválido.");
    const c=await db.prepare("SELECT * FROM customers WHERE token_hash=? AND status='active'").bind(await hash(code)).first();
    if(!c)fail(401,"Código inválido ou cartão indisponível.");
    return json({customer:viewCustomer(c)},200,cookie(req,"vf_customer",code,31536000));
  }
  if(path==="/api/customer/code"&&method==="GET"){if(!await currentCustomer(req,db))fail(401,"Acesse seu cartão primeiro.");return json({code:cookies(req).vf_customer});}
  if(path==="/api/customer/logout"&&method==="POST")return json({ok:true},200,cookie(req,"vf_customer","",0));

  if(path==="/api/admin/setup"&&method==="GET"){
    const a=await db.prepare("SELECT must_change FROM admin WHERE id=1").first();return json({initial:!a||!!a.must_change});
  }
  if(path==="/api/admin/login"&&method==="POST"){
    await rate(db,"admin:"+ip,8,900);const b=await body(req);let a=await db.prepare("SELECT * FROM admin WHERE id=1").first();
    const u=str(b.username,60).toLowerCase(),p=typeof b.password==="string"?b.password:"";
    if(!a){
      if(!env.ADMIN_SETUP_KEY)fail(503,"Configure o segredo ADMIN_SETUP_KEY no Cloudflare antes do primeiro acesso.");
      if(!equal(String(b.setupKey||""),String(env.ADMIN_SETUP_KEY))||u!=="admim"||p!=="viralize2027")fail(401,"Login, senha ou chave de instalação incorretos.");
      const salt=random(16),ph=await passwordHash(p,salt);
      await db.prepare("INSERT OR IGNORE INTO admin(id,username,password_hash,salt,must_change) VALUES(1,?,?,?,1)").bind(u,ph,salt).run();
      a=await db.prepare("SELECT * FROM admin WHERE id=1").first();
    }
    if(u!==a.username||p.length>200||!equal(await passwordHash(p,a.salt),a.password_hash))fail(401,"Login ou senha incorretos.");
    if(a.must_change && (!env.ADMIN_SETUP_KEY||!equal(String(b.setupKey||""),String(env.ADMIN_SETUP_KEY))))fail(401,"Informe a chave de instalação até alterar a senha inicial.");
    const t=random();
    await db.batch([db.prepare("DELETE FROM admin_sessions WHERE expires_at<=?").bind(now()),db.prepare("INSERT INTO admin_sessions(token_hash,expires_at) VALUES(?,?)").bind(await hash(t),now()+43200),db.prepare("DELETE FROM login_limits WHERE key=?").bind("admin:"+ip)]);
    return json({admin:safeAdmin(a)},200,cookie(req,"vf_admin",t,43200));
  }
  if(path==="/api/admin/session"&&method==="GET"){try{return json({admin:safeAdmin(await requireAdmin(req,db,true))});}catch(e){if(e.status===401)return json({admin:null});throw e;}}
  if(path==="/api/admin/logout"&&method==="POST"){
    const t=cookies(req).vf_admin;if(t)await db.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(await hash(t)).run();
    return json({ok:true},200,cookie(req,"vf_admin","",0));
  }
  if(path==="/api/admin/profile"&&method==="POST"){
    const a=await requireAdmin(req,db,true),b=await body(req);
    const username=str(b.username,60).toLowerCase(),displayName=validName(b.displayName),avatar=img(b.avatar);
    if(!/^[a-z0-9._-]{3,60}$/.test(username))fail(400,"Login deve ter 3 a 60 caracteres (letras, números, ponto, hífen ou sublinhado).");
    const p=typeof b.newPassword==="string"?b.newPassword:"";
    if(a.must_change&&!p)fail(400,"Escolha uma nova senha para continuar.");
    const change=!!p||username!==a.username;
    if(change&&!equal(await passwordHash(String(b.currentPassword||"").slice(0,200),a.salt),a.password_hash))fail(400,"Senha atual incorreta.");
    if(p&&(p.length<6||p.length>200||p==="viralize2027"))fail(400,"Use uma senha diferente com 6 a 200 caracteres.");
    const salt=p?random(16):a.salt,ph=p?await passwordHash(p,salt):a.password_hash;
    const token=cookies(req).vf_admin;
    const ops=[db.prepare("UPDATE admin SET username=?,display_name=?,avatar=?,password_hash=?,salt=?,must_change=0 WHERE id=1").bind(username,displayName,avatar,ph,salt)];
    if(change)ops.push(db.prepare("DELETE FROM admin_sessions WHERE token_hash!=?").bind(await hash(token)));
    await db.batch(ops);
    return json({admin:{username,displayName,avatar,mustChange:false}});
  }
  if(!path.startsWith("/api/admin/"))fail(404,"Rota não encontrada.");
  await requireAdmin(req,db);
  // QR do cartão é um identificador, nunca um token de acesso ou autorização.
  const scanId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const scanCustomer=(c,goal)=>({customer:{id:c.id,name:c.name,phone:c.phone,points:c.points,redemptions:c.redemptions,status:c.status,updatedAt:c.updated_at},goal});
  if(path==="/api/admin/scan"&&method==="POST"){
    const b=await body(req),raw=str(b.code,100).trim(),code=raw.replace(/^VF1:/i,"").toLowerCase();
    let c;
    if(scanId.test(code)){
      c=await db.prepare("SELECT "+customerColumns+" FROM customers WHERE id=?").bind(code).first();
    }else if(/^[0-9a-f]{8}$/.test(code)){
      const r=await db.prepare("SELECT "+customerColumns+" FROM customers WHERE substr(replace(id,'-',''),-8)=? LIMIT 2").bind(code).all();
      if(r.results.length>1)fail(409,"Mais de um cartão tem esse código curto. Leia o QR Code completo ou procure pelo WhatsApp.");
      c=r.results[0];
    }else fail(400,"Este código não é um cartão de fidelidade Viralize.");
    if(!c)fail(404,"Cartão não encontrado neste estabelecimento.");
    if(c.status!=="active")fail(409,"Este cartão está arquivado ou na lixeira. Restaure o cadastro antes de adicionar selos.");
    return json(scanCustomer(c,(await settings(db)).goal));
  }
  if(path==="/api/admin/scan/confirm"&&method==="POST"){
    const b=await body(req),id=str(b.id,36).toLowerCase(),points=b.expectedPoints,updatedAt=str(b.updatedAt,60);
    if(!scanId.test(id)||!Number.isInteger(points)||points<0||!updatedAt)fail(400,"Leia e confira o cartão antes de confirmar a compra.");
    const goal=(await settings(db)).goal;
    if(points>=goal)fail(409,"Cartão completo. Registre o resgate antes de adicionar outro selo.");
    // Atualização atômica: evita duplo clique e repetição da mesma confirmação.
    const c=await db.prepare("UPDATE customers SET points=points+1,updated_at=datetime('now') WHERE id=? AND status='active' AND points=? AND updated_at=? AND points<? RETURNING "+customerColumns).bind(id,points,updatedAt,goal).first();
    if(!c)fail(409,"O cartão foi alterado. Leia novamente para confirmar o saldo atual.");
    return json(scanCustomer(c,goal));
  }
  if(path==="/api/admin/settings"&&method==="GET")return json({settings:await settings(db)});
  if(path==="/api/admin/settings"&&method==="PUT"){
    const s=normalizeConfig(await body(req));
    await db.prepare("INSERT INTO config(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data").bind(JSON.stringify(s)).run();return json({settings:s});
  }
  if(path==="/api/admin/customers"&&method==="GET"){
    const s=status(url.searchParams.get("status"));const q=str(url.searchParams.get("q"),100);
    const like="%"+q.replace(/[\\%_]/g,m=>"\\"+m)+"%",digits=q.replace(/\D/g,"");
    const filter="status=? AND (name LIKE ? ESCAPE '\\' OR phone LIKE ?)";
    const args=[s,like,digits?"%"+digits+"%":"__none__"];
    const offset=Math.max(0,Math.min(1000000,Number(url.searchParams.get("offset"))||0));
    const [rows,count,stats]=await Promise.all([
      db.prepare("SELECT "+customerColumns+" FROM customers WHERE "+filter+" ORDER BY updated_at DESC,id LIMIT 50 OFFSET ?").bind(...args,offset).all(),
      db.prepare("SELECT COUNT(*) AS n FROM customers WHERE "+filter).bind(...args).first(),
      db.prepare("SELECT status,COUNT(*) AS n,COALESCE(SUM(points),0) AS points,COALESCE(SUM(redemptions),0) AS redemptions FROM customers GROUP BY status").all()
    ]);
    return json({customers:rows.results,total:count.n,stats:stats.results});
  }
  if(path==="/api/admin/customers"&&method==="POST"){const c=await newCustomer(db,await body(req));return json({customer:viewCustomer(c),code:c.token},201);}
  if(path==="/api/admin/bulk"&&method==="POST"){
    const b=await body(req);const action=b.action,s=status(b.status);
    if(action==="purge"&&s==="trash"){if(b.confirm!=="APAGAR")fail(400,"Digite APAGAR.");await db.prepare("DELETE FROM customers WHERE status='trash'").run();}
    else if(action==="archive"&&s==="active")await db.prepare("UPDATE customers SET status='archived',updated_at=datetime('now') WHERE status='active'").run();
    else if(action==="trash"&&s!=="trash")await db.prepare("UPDATE customers SET previous_status=status,status='trash',updated_at=datetime('now') WHERE status=?").bind(s).run();
    else if(action==="restore"&&s==="trash")await db.prepare("UPDATE customers SET status=previous_status,updated_at=datetime('now') WHERE status='trash'").run();
    else if(action==="restore"&&s==="archived")await db.prepare("UPDATE customers SET status='active',updated_at=datetime('now') WHERE status='archived'").run();
    else fail(400,"Ação inválida.");return json({ok:true});
  }
  const match=path.match(/^\/api\/admin\/customers\/([a-f0-9-]+)(?:\/(history|action))?$/);
  if(match){
    const [,id,part]=match;
    let c=await db.prepare("SELECT "+customerColumns+" FROM customers WHERE id=?").bind(id).first();if(!c)fail(404,"Cliente não encontrado.");
    if(part==="history"&&method==="GET"){const rows=await db.prepare("SELECT action,delta,balance,created_at FROM history WHERE customer_id=? ORDER BY id DESC LIMIT 100").bind(id).all();return json({history:rows.results});}
    if(!part&&method==="PUT"){
      const b=await body(req),name=validName(b.name),p=phone(b.phone);
      const other=await db.prepare("SELECT id FROM customers WHERE phone=? AND id!=?").bind(p,id).first();if(other)fail(409,"WhatsApp já cadastrado.");
      try{await db.prepare("UPDATE customers SET name=?,phone=?,updated_at=datetime('now') WHERE id=?").bind(name,p,id).run();}catch(e){if(String(e).includes("UNIQUE"))fail(409,"WhatsApp já cadastrado.");throw e;}
      return json({ok:true});
    }
    if(part==="action"&&method==="POST"){
      const b=await body(req),a=b.action,goal=(await settings(db)).goal;
      let stmt;
      if(a==="add")stmt=db.prepare("UPDATE customers SET points=points+1,updated_at=datetime('now') WHERE id=? AND status='active' AND points<?").bind(id,goal);
      else if(a==="remove")stmt=db.prepare("UPDATE customers SET points=points-1,updated_at=datetime('now') WHERE id=? AND status='active' AND points>0").bind(id);
      else if(a==="redeem")stmt=db.prepare("UPDATE customers SET points=points-?,redemptions=redemptions+1,updated_at=datetime('now') WHERE id=? AND status='active' AND points>=?").bind(goal,id,goal);
      else if(a==="archive")stmt=db.prepare("UPDATE customers SET status='archived',updated_at=datetime('now') WHERE id=? AND status='active'").bind(id);
      else if(a==="trash")stmt=db.prepare("UPDATE customers SET previous_status=status,status='trash',updated_at=datetime('now') WHERE id=? AND status!='trash'").bind(id);
      else if(a==="restore")stmt=db.prepare("UPDATE customers SET status=CASE WHEN status='trash' THEN previous_status ELSE 'active' END,updated_at=datetime('now') WHERE id=? AND status!='active'").bind(id);
      else if(a==="purge"&&b.confirm==="APAGAR")stmt=db.prepare("DELETE FROM customers WHERE id=? AND status='trash'").bind(id);
      else if(a==="code"&&c.status==="active"){const token=random();await db.prepare("UPDATE customers SET token_hash=? WHERE id=? AND status='active'").bind(await hash(token),id).run();return json({code:token});}
      else fail(400,"Ação inválida.");
      const result=await stmt.run();if(!result.meta.changes)fail(409,"A ação não pode ser realizada no estado atual do cartão.");return json({ok:true});
    }
  }
  fail(404,"Rota não encontrada.");
}
function secure(response){
  const h=new Headers(response.headers);
  h.set("Permissions-Policy","camera=(self), microphone=(), geolocation=()");
  h.set("X-Content-Type-Options","nosniff");h.set("Referrer-Policy","no-referrer");h.set("X-Frame-Options","DENY");
  h.set("Content-Security-Policy","default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; manifest-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'");
  return new Response(response.body,{status:response.status,headers:h});
}
// O manifesto e os ícones respeitam a identidade de cada instalação.
async function pwaSettings(env){
 try{return env.DB?await settings(env.DB):{...defaults};}
 catch{return {...defaults};}
}
async function manifestResponse(env){
 const s=await pwaSettings(env),name=str(s.businessName,100)||defaults.businessName;
 const background=color(s.background,defaults.background);
 const manifest={
  id:"/",name:name+" • Fidelidade",short_name:name.slice(0,28),
  description:"Acompanhe seus selos e recompensas.",
  lang:"pt-BR",start_url:"/",scope:"/",display:"standalone",
  theme_color:background,background_color:background,
  icons:[
   {src:"/pwa-icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
   {src:"/pwa-icon-512.png",sizes:"512x512",type:s.icon512?.startsWith("data:image/jpeg;")?"image/jpeg":"image/png",purpose:"any"}
  ]
 };
 return new Response(JSON.stringify(manifest),{headers:{"Content-Type":"application/manifest+json; charset=utf-8","Cache-Control":"no-store"}});
}
async function pwaIcon(req,env,size){
 const s=await pwaSettings(env),value=s["icon"+size]||"";
 // Only a previously validated PNG/JPEG, generated as a square in the admin.
 const match=value.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
 if(match&&(size!==192||match[1]==="png")){
  const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
  return new Response(bytes,{headers:{"Content-Type":"image/"+match[1],"Cache-Control":"no-cache"}});
 }
 const url=new URL("/icons/app-"+size+".png",req.url);
 const r=await env.ASSETS.fetch(new Request(url,req));
 const headers=new Headers(r.headers);headers.set("Cache-Control","no-cache");
 return new Response(r.body,{status:r.status,headers});
}
export default {async fetch(req,env){
  const url=new URL(req.url);
  try{
    if(url.pathname.startsWith("/api/"))return secure(await api(req,env,url));
    if((req.method==="GET"||req.method==="HEAD")&&url.pathname==="/manifest.webmanifest")return secure(await manifestResponse(env));
    if((req.method==="GET"||req.method==="HEAD")&&url.pathname==="/pwa-icon-192.png")return secure(await pwaIcon(req,env,192));
    if((req.method==="GET"||req.method==="HEAD")&&url.pathname==="/pwa-icon-512.png")return secure(await pwaIcon(req,env,512));
    if(url.pathname==="/admin"||url.pathname==="/admin/"){url.pathname="/";return secure(await env.ASSETS.fetch(new Request(url,req)));}
    return secure(await env.ASSETS.fetch(req));
  }catch(e){if(e instanceof ApiError)return secure(json({error:e.message},e.status));console.error("Falha interna:",e?.message);return secure(json({error:"Não foi possível concluir a operação. Confira a configuração do banco e tente novamente."},500));}
}};
