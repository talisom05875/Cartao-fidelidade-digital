import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('// QR individual do cartão:'),app.indexOf('async function showQr(){'));
test('Frontend: QR não contém segredo, identifica cliente e só adiciona após confirmação',async()=>{
 const id='d12ba35e-2fe2-4a49-950c-01020304abcd';
 const record={id,name:'Cliente Teste',phone:'5585999999999',points:1,updatedAt:'2026-12-20 23:30:00'};
 const panel={isConnected:true},head={isConnected:true},status={textContent:'',className:''},events={};
 const modal={open:true,firstElementChild:head,querySelector(q){if(q==='[data-scanner]')return panel;if(q==='#scan-status')return status;return null;},addEventListener(n,fn){events[n]=fn;}};
 const apiCalls=[],modals=[];
 const context=vm.createContext({modal,document:{addEventListener(){},createElement(){return {width:20,height:20,getContext(){return {fillRect(){}}},toDataURL(){return 'data:image/png;base64,TEST'}}}},window:{},navigator:{},console,customer:record,tab:'customers',loadCustomers:async()=>{},api:async(path,method,b)=>{apiCalls.push({path,b});return {customer:{...record,points:path.endsWith('/confirm')?2:1},goal:10};},showModal:(title,content)=>modals.push({title,content}),btn:(label,action,classes,attrs)=>'<button data-action="'+action+'" '+(attrs||'')+'>'+label+'</button>',esc:s=>String(s),displayPhone:s=>s,initials:()=> 'CT',toast(){},qrMatrix:()=>({matrix:[[true,false],[false,true]]}),loadScript:async()=>{},cancelAnimationFrame(){}});
 vm.runInContext(source,context);
 const run=s=>vm.runInContext(s,context);
 assert.equal(run('cardQrPayload(customer.id)'),'VF1:'+id);
 assert.equal(run('shortCardCode(customer.id)'),'0304ABCD');
 assert.equal(run("validScanCode('https://example.com/',true)"),'');
 assert.equal(run("validScanCode('0304ABCD')"),'0304ABCD');
 run('showCustomerQr()');assert.match(modals.at(-1).content,/Cliente Teste/);assert.match(modals.at(-1).content,/0304ABCD/);
 await run("lookupScannedCard(cardQrPayload(customer.id))");
 assert.equal(apiCalls.length,1);assert.equal(apiCalls[0].path,'/admin/scan');assert.match(modals.at(-1).content,/Cliente Teste/);assert.match(modals.at(-1).content,/1 \/ 10/);
 await run('confirmScannedStamp()');assert.equal(apiCalls.length,2);assert.equal(apiCalls.at(-1).path,'/admin/scan/confirm');assert.equal(apiCalls.at(-1).b.expectedPoints,1);assert.match(modals.at(-1).content,/2 \/ 10/);
 await run('confirmScannedStamp()');assert.equal(apiCalls.length,2);
 // Native decoder path.
 context.window.BarcodeDetector=class {static async getSupportedFormats(){return ['qr_code']}async detect(){return [{rawValue:'VF1:'+id}]}};
 const result=await run('(async()=>decodeQrCanvas({},await getQrDecoder()))()');assert.equal(result,'VF1:'+id);
 // JS fallback decoder path.
 delete context.window.BarcodeDetector;context.window.jsQR=()=>({data:'VF1:'+id});
 context.fakeCanvas={width:2,height:2,getContext(){return {getImageData(){return {data:new Uint8ClampedArray(16)}}}}};
 assert.equal(await run('(async()=>decodeQrCanvas(fakeCanvas,await getQrDecoder()))()'),'VF1:'+id);
 assert.match(app,/Mostrar meu QR Code/);assert.match(app,/Ler QR Code/);
});
