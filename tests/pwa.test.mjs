import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker,{defaults} from '../src/worker.js';
import {createDb} from './d1-mock.mjs';
const base='https://cartao-test.workers.dev';
const icon=readFileSync(new URL('../public/icons/app-192.png',import.meta.url));
const icon512=readFileSync(new URL('../public/icons/app-512.png',import.meta.url));
test('Manifesto dinâmico, ícone padrão/personalizado e preservação dos dados de configuração',async()=>{
 const DB=createDb(),env={DB,ADMIN_SETUP_KEY:'chave-segura-de-teste',ASSETS:{async fetch(req){assert.equal(new URL(req.url).pathname,'/icons/app-192.png');return new Response(icon,{headers:{'Content-Type':'image/png'}})}}};
 let session='';
 async function request(path,method='GET',data){
  const headers={};if(session)headers.Cookie=session;
  if(method!=='GET'){headers.Origin=base;headers['Content-Type']='application/json'}
  const res=await worker.fetch(new Request(base+path,{method,headers,...(method!=='GET'?{body:JSON.stringify(data||{})}:{})}),env);
  const cookie=res.headers.get('set-cookie');if(cookie?.startsWith('vf_admin='))session=cookie.split(';')[0];return res;
 }
 const first=await request('/manifest.webmanifest');assert.equal(first.status,200);assert.match(first.headers.get('content-type'),/manifest\+json/);const fm=await first.json();assert.equal(fm.display,'standalone');assert.equal(fm.start_url,'/');assert.equal(fm.icons[0].sizes,'192x192');assert.equal(fm.icons[1].sizes,'512x512');
 const fallback=await request('/pwa-icon-192.png');assert.deepEqual(Buffer.from(await fallback.arrayBuffer()),icon);
 assert.equal((await request('/api/admin/login','POST',{username:'admim',password:'viralize2027',setupKey:'chave-segura-de-teste'})).status,200);
 assert.equal((await request('/api/admin/profile','POST',{username:'admim',displayName:'Meu Perfil',avatar:'',currentPassword:'viralize2027',newPassword:'senha8'})).status,200);
 const data={...defaults,businessName:'Hamburgueria do João',goal:7,icon192:'data:image/png;base64,'+icon.toString('base64'),icon512:"data:image/png;base64,"+icon512.toString("base64"),background:'#FFFFFF'};
 const save=await request('/api/admin/settings','PUT',data);assert.equal(save.status,200,await save.clone().text());
 const manifest=await (await request('/manifest.webmanifest')).json();assert.equal(manifest.short_name,'Hamburgueria do João');assert.equal(manifest.theme_color,'#FFFFFF');assert.equal(manifest.icons[1].type,'image/png');
 const custom=await request('/pwa-icon-192.png');assert.deepEqual(Buffer.from(await custom.arrayBuffer()),icon);
 const publicData=await(await request('/api/public')).json();assert.equal(publicData.settings.goal,7);assert.equal(publicData.settings.businessName,'Hamburgueria do João');assert.equal(publicData.settings.icon192,undefined);assert.equal(publicData.settings.icon512,undefined);
 assert.match(custom.headers.get('content-security-policy'),/manifest-src 'self'/);
});
