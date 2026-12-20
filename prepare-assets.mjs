// Executado no build do Cloudflare. Os arquivos de conversão e QR ficam locais,
// sem depender de sites de QR, uploads externos ou CDNs em tempo de execução.
import { createRequire } from 'node:module';
import { mkdirSync, cpSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
const require = createRequire(import.meta.url);
const root = new URL('./public/vendor/',import.meta.url);
mkdirSync(root,{recursive:true});
const base = new URL('./public/vendor/',import.meta.url);
const local = file => new URL(file,base);
const heicEntry=require.resolve('heic-to/csp');
const heicDir=dirname(heicEntry);
cpSync(heicDir,local('heic'),{recursive:true,force:true});
if(basename(heicEntry)!=='heic-to.js')copyFileSync(heicEntry,local('heic/heic-to.js'));
copyFileSync(require.resolve('jsqr'),local('jsqr.js'));
copyFileSync(require.resolve('utif'),local('utif.js'));
copyFileSync(require.resolve('pako/dist/pako.min.js'),local('pako.js'));
for(const file of ['heic/heic-to.js','jsqr.js','utif.js','pako.js']){
 if(!existsSync(local(file)))throw new Error('Dependência ausente: '+file);
}
const qrLicense=join(dirname(require.resolve('jsqr')),'..','LICENSE');
if(existsSync(qrLicense))copyFileSync(qrLicense,local('jsqr-LICENSE.txt'));
console.log('Imagens e leitor de QR Code: arquivos preparados.');
