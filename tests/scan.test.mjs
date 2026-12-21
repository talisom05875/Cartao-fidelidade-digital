import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{defaults} from '../src/worker.js';
import {createDb} from './d1-mock.mjs';
test('QR individual: consulta autenticada, confirmação única, selos manuais e bloqueio de arquivados',async()=>{
 const base='https://cartao.example',DB=createDb(),env={DB,ADMIN_SETUP_KEY:'instalacao-privada'};
 let admin='',customer='';
 async function call(path,method='GET',data,who='admin',expected=200){
  const headers={};
  if(who==='admin'&&admin)headers.Cookie=admin;
  if(who==='customer'&&customer)headers.Cookie=customer;
  if(method!=='GET'){headers.Origin=base;headers['Content-Type']='application/json';}
  const res=await worker.fetch(new Request(base+'/api'+path,{method,headers,...(method!=='GET'?{body:JSON.stringify(data||{})}:{})}),env);
  const dataOut=await res.json();assert.equal(res.status,expected,JSON.stringify(dataOut));
  const cookie=res.headers.get('set-cookie');if(cookie){if(cookie.startsWith('vf_admin='))admin=cookie.split(';')[0];else customer=cookie.split(';')[0];}
  return dataOut;
 }
 await call('/admin/login','POST',{username:'admim',password:'viralize2027',setupKey:'instalacao-privada'},'none');
 await call('/admin/profile','POST',{username:'gestor',displayName:'Gerente',avatar:'',currentPassword:'viralize2027',newPassword:'fidel6'});
 await call('/admin/settings','PUT',{...defaults,goal:3});
 const created=await call('/customer/register','POST',{name:'Lívia Souza',phone:'85998765432'},'none',201);
 const c=created.customer,id=c.id,code='VF1:'+id,short=id.replace(/-/g,'').slice(-8).toUpperCase();
 assert.match(id,/^[a-f0-9-]{36}$/);
 await call('/admin/scan','POST',{code},'customer',401);
 await call('/admin/scan','POST',{code:'https://outraloja.com'},'admin',400);
 await call('/admin/scan','POST',{code:'VF1:11111111-1111-4111-8111-111111111111'},'admin',404);
 const lookup=await call('/admin/scan','POST',{code});assert.equal(lookup.customer.name,'Lívia Souza');assert.equal(lookup.customer.points,0);assert.equal(lookup.goal,3);
 assert.equal((await call('/public','GET',null,'customer')).customer.points,0,'Escanear sozinho nunca adiciona selo');
 const confirmation={id,expectedPoints:lookup.customer.points,updatedAt:lookup.customer.updatedAt};
 await call('/admin/scan/confirm','POST',confirmation,'customer',401);
 assert.equal((await call('/admin/scan/confirm','POST',confirmation)).customer.points,1);
 await call('/admin/scan/confirm','POST',confirmation,'admin',409);
 const lookup2=await call('/admin/scan','POST',{code:short});assert.equal(lookup2.customer.id,id);assert.equal(lookup2.customer.points,1);
 await call('/admin/customers/'+id+'/action','POST',{action:'add'}); // operação manual existente
 await call('/admin/scan/confirm','POST',{id,expectedPoints:lookup2.customer.points,updatedAt:lookup2.customer.updatedAt},'admin',409);
 const lookup3=await call('/admin/scan','POST',{code});
 assert.equal((await call('/admin/scan/confirm','POST',{id,expectedPoints:lookup3.customer.points,updatedAt:lookup3.customer.updatedAt})).customer.points,3);
 const completed=await call('/admin/scan','POST',{code});assert.equal(completed.customer.points,3);
 await call('/admin/scan/confirm','POST',{id,expectedPoints:3,updatedAt:completed.customer.updatedAt},'admin',409);
 const h=await call('/admin/customers/'+id+'/history');assert.equal(h.history.length,3);
 await call('/admin/customers/'+id+'/action','POST',{action:'redeem'});assert.equal((await call('/public','GET',null,'customer')).customer.points,0);
 await call('/admin/customers/'+id+'/action','POST',{action:'archive'});
 await call('/admin/scan','POST',{code},'admin',409);
 await call('/admin/customers/'+id+'/action','POST',{action:'restore'});
 assert.equal((await call('/admin/scan','POST',{code})).customer.name,'Lívia Souza');
});
