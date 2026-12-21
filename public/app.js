const app=document.querySelector('#app'),modal=document.querySelector('#modal'),toastEl=document.querySelector('#toast');
let admin=null,config=null,customer=null,tab='customers',listStatus='active',query='',offset=0,listData=null,draft=null,profileDraft=null,toastTimer,requestSerial=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const initials=s=>String(s||'V').trim().split(/\s+/).slice(0,2).map(w=>w[0]?.toUpperCase()).join('');
const safeImage=s=>typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)?s:'';
const image=(s,alt='')=>safeImage(s)?'<img src="'+safeImage(s)+'" alt="'+esc(alt)+'">':'';
const digit=v=>String(v||'').replace(/\D/g,'');
const displayPhone=p=>{p=digit(p);if(p.startsWith('55')&&(p.length===13||p.length===12)){const n=p.slice(4);return '+55 ('+p.slice(2,4)+') '+n.slice(0,-4)+'-'+n.slice(-4)}return p?'+'+p:''};
const date=s=>s?new Date(s.replace(' ','T')+'Z').toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'';
function toast(message){toastEl.textContent=message;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),4500);}
async function api(path,method='GET',data){const res=await fetch('/api'+path,{method,credentials:'same-origin',...(method!=='GET'?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data||{})}:{})});let j;try{j=await res.json()}catch{throw new Error('Não foi possível acessar o servidor. Confira a publicação.')};if(!res.ok){const e=new Error(j.error||'Erro ao salvar.');e.status=res.status;throw e;}return j;}
function showModal(title,content){modal.innerHTML='<div class="modal-head"><h2>'+esc(title)+'</h2><button class="close" data-action="close" aria-label="Fechar">×</button></div>'+content;if(!modal.open)modal.showModal();}
function closeModal(){if(modal.open)modal.close();}
const btn=(label,action,classes='',attrs='')=>'<button type="button" class="btn '+classes+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';
const field=(label,name,value='',type='text',attrs='')=>'<label class="field">'+label+'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+attrs+'></label>';
function loading(){app.innerHTML='<div class="loading"><span class="spinner"></span><p>Carregando…</p></div>';}
function failure(e){app.innerHTML='<main class="public-error"><h2>Não foi possível abrir o sistema</h2><p class="error" style="margin:15px 0">'+esc(e.message)+'</p><button class="btn" data-action="reload">Tentar novamente</button></main>';}
function notice(msg){const n=(modal.open?modal.querySelector('.form-error'):null)||app.querySelector('.form-error');if(n){n.textContent=msg;n.classList.remove('hidden')}else toast(msg)}
function clearError(el){const n=el.querySelector('.form-error');if(n){n.textContent='';n.classList.add('hidden')}}
const fonts={system:'system-ui,sans-serif',rounded:'"Trebuchet MS",sans-serif',serif:'Georgia,serif',mono:'"Courier New",monospace',classic:'Arial,Helvetica,sans-serif',compact:'"Arial Narrow",Arial,sans-serif'};
function rgbColor(v,f){return /^#[a-f0-9]{6}$/i.test(v)?v:f;}
function contrast(c){const h=rgbColor(c,'#FFD600').substring(1),a=[0,2,4].map(i=>parseInt(h.substring(i,i+2),16)/255),l=a.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return (.2126*l[0]+.7152*l[1]+.0722*l[2])>.179?'#161616':'#FFFFFF';}
function theme(s){return '--bg:'+rgbColor(s.background,'#F7F7F4')+';--fg:'+rgbColor(s.foreground,'#171717')+';--card:'+rgbColor(s.card,'#191919')+';--cardtext:'+rgbColor(s.cardText,'#FFFFFF')+';--button:'+rgbColor(s.button,'#FFD600')+';--buttontext:'+rgbColor(s.buttonText,'#181818')+';--stamp:'+rgbColor(s.stamp,'#FFD600')+';--stampink:'+contrast(s.stamp)+';--font:'+(fonts[s.font]||fonts.system);}
// Instalação PWA: o convite aparece uma vez por abertura da página,
// sem reaparecer durante cadastro, atualização de selos ou outras ações.
const installDialog=document.querySelector('#install-dialog');
let installPrompt=null,guideShown=false,installedThisPage=false;
const isAdminPage=location.pathname==='/admin'||location.pathname==='/admin/';
function isInstalled(){
 return installedThisPage||navigator.standalone===true||
  ['standalone','fullscreen','minimal-ui','window-controls-overlay'].some(mode=>window.matchMedia?.('(display-mode: '+mode+')').matches);
}
function deviceKind(){
 const ua=navigator.userAgent||'';
 if(/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return 'ios';
 if(/Android/i.test(ua))return 'android';
 return 'desktop';
}
function mobileVisitor(){
 return deviceKind()!=='desktop'||(/Mobi|Mobile/i.test(navigator.userAgent||''));
}
function embeddedBrowser(){
 return /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|MicroMessenger|; wv\)/i.test(navigator.userAgent||'');
}
function installBanner(s){
 if(isInstalled())return '';
 return '<section class="install-banner" id="install-banner"><div class="install-banner-head"><span class="install-app-icon">'+(image(s.logo,'')||'<img src="/pwa-icon-192.png" alt="">')+'</span><div><b>Seu cartão na tela de início</b><p>Acesse seus selos com um toque.</p></div></div><button type="button" class="public-btn install-trigger" data-action="install-guide">Instalar aplicativo <span aria-hidden="true">↓</span></button></section>';
}
function installStep(number,title,description){
 return '<li><span class="install-number" aria-hidden="true">'+number+'</span><div><strong>'+title+'</strong><p>'+description+'</p></div></li>';
}
function closeInstall(){
 if(installDialog?.open){if(typeof installDialog.close==='function')installDialog.close();else installDialog.removeAttribute('open');}
}
function syncNativeInstall(){
 if(!installDialog?.open)return;
 const native=installDialog.querySelector('[data-action="install-native"]');
 const hint=installDialog.querySelector('#install-native-hint');
 if(native)native.hidden=!installPrompt||isInstalled();
 if(hint)hint.hidden=!installPrompt||isInstalled();
}
function showInstallGuide(){
 if(isAdminPage||!config||!installDialog||isInstalled())return;
 const device=deviceKind(),external=embeddedBrowser();
 let steps,tip;
 if(device==='ios'){
  steps=installStep('1','Abra o menu Compartilhar','Na barra do Safari, toque no símbolo de compartilhamento (quadrado com seta para cima).')+
    installStep('2','Escolha Adicionar à Tela de Início','Role as opções e encontre “Adicionar à Tela de Início”.')+
    installStep('3','Toque em Adicionar','Se aparecer “Abrir como app”, deixe ativado. Confirme para criar o ícone.');
  tip='No iPhone, use o Safari se a opção de adicionar não estiver disponível no navegador atual.';
 }else if(device==='android'){
  steps=installStep('1','Abra o menu do navegador','No Chrome, toque nos três pontinhos no canto superior da tela.')+
    installStep('2','Toque em Instalar app','Pode aparecer também “Adicionar à tela inicial”.')+
    installStep('3','Confirme a instalação','O cartão aparecerá junto dos seus outros aplicativos.');
  tip='Se o botão Instalar agora estiver disponível abaixo, você pode pular os passos e instalar diretamente.';
 }else{
  steps=installStep('1','Abra o menu do navegador','No Chrome ou Edge, procure a opção de instalar o site ou aplicativo.')+
    installStep('2','Confirme a instalação','O navegador cria um atalho para o seu cartão.');
  tip='No celular, leia o QR Code do estabelecimento para adicionar o cartão à tela de início.';
 }
 const accent=rgbColor(config.button,'#FFD600');
 installDialog.style.setProperty('--install-accent',accent);
 installDialog.style.setProperty('--install-ink',contrast(accent));
 installDialog.innerHTML='<div class="install-top"><span class="install-app-icon large">'+(image(config.logo,'')||'<img src="/pwa-icon-192.png" alt="">')+'</span><button type="button" class="install-close" data-action="close-install" aria-label="Fechar instruções de instalação">×</button></div>'+
  '<h2 id="install-title">Tenha seu cartão sempre à mão</h2><p class="install-subtitle">Adicione <strong>'+esc(config.businessName)+'</strong> à tela de início do seu aparelho.</p>'+
  (external?'<div class="install-note">Abra esta página no '+(device==='ios'?'Safari':'Chrome')+' pelo menu do aplicativo em que você está. Depois siga as etapas abaixo.</div>':'')+
  '<ol class="install-steps">'+steps+'</ol>'+
  '<p class="install-tip">'+tip+'</p>'+
  '<div class="install-dialog-actions">'+
  '<button type="button" class="install-primary" data-action="install-native" hidden>Instalar agora</button>'+
  '<button type="button" class="install-primary install-understood" data-action="close-install">Entendi</button>'+
  '<p id="install-native-hint" hidden>Ou instale diretamente agora para criar o atalho.</p>'+
  '<button type="button" class="install-skip" data-action="close-install">Agora não</button></div>';
 if(!installDialog.open){
  if(typeof installDialog.showModal==='function')installDialog.showModal();
  else installDialog.setAttribute('open','');
 }
 syncNativeInstall();
}
async function promptInstall(){
 if(!installPrompt){showInstallGuide();return;}
 const prompt=installPrompt;installPrompt=null;
 try{
  await prompt.prompt();
  const result=await prompt.userChoice;
  if(result?.outcome==='accepted'){installedThisPage=true;closeInstall();document.querySelector('#install-banner')?.remove();toast('Cartão adicionado à tela de início.');}
  else{syncNativeInstall();}
 }catch{syncNativeInstall();toast('Siga os passos para adicionar o cartão à tela de início.');}
}
function maybeOfferInstall(){
 if(guideShown||!mobileVisitor()||isInstalled()||isAdminPage)return;
 guideShown=true;showInstallGuide();
}
window.addEventListener('beforeinstallprompt',event=>{
 if(isAdminPage||isInstalled())return;
 event.preventDefault();installPrompt=event;syncNativeInstall();
});
window.addEventListener('appinstalled',()=>{
 installedThisPage=true;installPrompt=null;closeInstall();document.querySelector('#install-banner')?.remove();
});
if(!isAdminPage&&'serviceWorker' in navigator&&window.isSecureContext){
 navigator.serviceWorker.register('/service-worker.js',{scope:'/',updateViaCache:'none'}).catch(err=>console.warn('Atalho PWA:',err.message));
}
// Cria ícones personalizados ao salvar a aparência. O software continua a
// funcionar se o navegador não puder gerar o ícone, usando um ícone padrão.
async function createStoreIcons(s){
 const logo=safeImage(s.logo);let im=null;
 if(logo){
  try{im=new Image();await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject;im.src=logo;});}catch{im=null;}
 }
 const bg=rgbColor(s.button,'#FFD600'),ink=contrast(bg);
 const results={};
 for(const size of [192,512]){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,size,size);
  if(im&&im.naturalWidth&&im.naturalHeight){
   const ratio=Math.min(size*.76/im.naturalWidth,size*.76/im.naturalHeight);
   const w=im.naturalWidth*ratio,h=im.naturalHeight*ratio;
   ctx.imageSmoothingQuality='high';ctx.drawImage(im,(size-w)/2,(size-h)/2,w,h);
  }else{
   ctx.fillStyle=ink;ctx.font='bold '+Math.round(size*.34)+'px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(initials(s.businessName).slice(0,2),size/2,size/2,size*.7);
  }
  let data=canvas.toDataURL('image/png');
  if(size===512&&data.length>350000)data=canvas.toDataURL('image/jpeg',.82);
  results['icon'+size]=safeImage(data)&&data.length<=350000?data:'';
 }
 Object.assign(s,results);
}

function publicContent(s,c,preview=false){
  const goal=Math.min(30,Math.max(2,Number(s.goal)||10)),points=Math.max(0,Number(c?.points)||0),full=points>=goal,remaining=Math.max(0,goal-points);
  const reward=s.rewardStatus==='active'&&s.rewardName?s.rewardName:'sua recompensa';
  const stamps=Array.from({length:goal},(_,i)=>'<div class="stamp '+(i<points?'filled ':'')+(i===goal-1?'last':'')+'" aria-label="Selo '+(i+1)+(i<points?', preenchido':', pendente')+'">'+(i<points?'✓':i===goal-1?'🎁':'·')+'<span>'+(i+1)+'</span></div>').join('');
  return '<header class="public-brand"><div class="business-logo">'+(image(s.logo,'Logo')||esc(initials(s.businessName)))+'</div><div><div class="business-name">'+esc(s.businessName)+'</div><div class="brand-detail">Programa de fidelidade</div></div></header>'+
  '<section class="loyalty-card"><div class="between card-top"><div><div class="card-tag">Seu cartão digital</div><h1 class="card-title">Cartão fidelidade</h1><div class="customer-name">'+(c?'Olá, '+esc(c.name):'Cadastre-se para começar')+'</div></div><div class="card-corner" aria-hidden="true">✦</div></div><div class="stamps">'+stamps+'</div><div class="progress-line" role="progressbar" aria-label="Progresso" aria-valuenow="'+Math.min(points,goal)+'" aria-valuemax="'+goal+'"><i style="width:'+Math.min(100,points/goal*100)+'%"></i></div><div class="between progress-numbers"><span>'+points+' de '+goal+' selos</span><span>'+Math.min(100,Math.round(points/goal*100))+'%</span></div><p class="progress-description">'+(full?'🎉 Parabéns! Seu cartão está completo. Resgate no estabelecimento.': 'Faltam '+remaining+' '+(remaining===1?'selo':'selos')+' para ganhar '+esc(reward)+'.')+'</p></section>'+
  (!preview?'<div class="public-actions">'+(c?'<button class="public-btn" data-action="my-qr">Mostrar meu QR Code ▦</button><button class="public-btn public-btn-secondary" data-action="refresh">Atualizar meu cartão ↻</button><div class="between"><button class="public-link" data-action="customer-code">Meu código de acesso</button><button class="public-link" data-action="customer-logout">Sair</button></div>':'<button data-action="register" class="public-btn">Criar meu cartão →</button><button class="public-link" data-action="access">Já tenho um cartão</button>')+'</div>':'<div class="public-actions"><div class="public-btn">Meu cartão</div></div>')+
  (!preview?installBanner(s):'')+
  (s.rewardStatus==='active'&&(s.rewardName||s.rewardImage)?'<section class="public-section">'+(safeImage(s.rewardImage)?'<img class="reward-photo" src="'+safeImage(s.rewardImage)+'" alt="'+esc(s.rewardName)+'">':'<div class="reward-placeholder" aria-hidden="true">🎁</div>')+'<div class="reward-label">Sua recompensa gratuita</div><h2>'+esc(s.rewardName||'Recompensa')+'</h2><p>Complete '+goal+' selos e resgate no estabelecimento.</p></section>':'')+
  (s.productStatus==='active'&&(s.productTitle||s.productDescription)?'<section class="public-section"><h2>'+esc(s.productTitle)+'</h2><p>'+esc(s.productDescription)+'</p></section>':'')+
  (s.contactStatus==='active'&&(s.address||s.whatsapp)?'<section class="public-section contact"><h2>Visite nosso estabelecimento</h2>'+(s.address?'<div class="address"><span>⌖</span><span>'+esc(s.address)+'</span></div>':'')+(s.whatsapp?'<a class="public-btn" '+(preview?'':'href="https://wa.me/'+digit(s.whatsapp)+'" target="_blank" rel="noopener noreferrer"')+'>Conversar pelo WhatsApp ↗</a><div class="contact-phone">'+esc(displayPhone(s.whatsapp))+'</div>':'')+'</section>':'');
}
function renderPublic(){document.title=config.businessName+' · Cartão fidelidade';const appTitle=document.querySelector('meta[name="apple-mobile-web-app-title"]');if(appTitle)appTitle.content=config.businessName;const themeMeta=document.querySelector('meta[name="theme-color"]');if(themeMeta)themeMeta.content=rgbColor(config.background,'#F7F7F4');app.innerHTML='<main class="public-page" style="'+esc(theme(config))+'"><div class="public-wrap">'+publicContent(config,customer)+'<footer class="public-footer"><a class="viralize-credit" href="https://www.instagram.com/souviralize/" target="_blank" rel="noopener noreferrer" aria-label="Viralize Fidelidade no Instagram">Viralize Fidelidade ↗</a><a href="/admin">Área do estabelecimento</a></footer></div></main>';}
async function loadPublic(){const j=await api('/public');config=j.settings;customer=j.customer;renderPublic();maybeOfferInstall();}
function registerModal(){showModal('Crie seu cartão','<p class="muted small" style="margin-bottom:16px">Informe apenas seu nome e WhatsApp. O estabelecimento registra suas compras.</p><form data-form="register" class="stack">'+field('Nome','name','','text','required maxlength="100" autocomplete="name"')+field('WhatsApp com DDD','phone','','tel','required maxlength="24" placeholder="(85) 99999-9999" autocomplete="tel"')+'<p class="tiny muted">Seu nome e telefone são usados pelo estabelecimento para identificar seu cartão. Guarde seu código de acesso para recuperar o cartão em outro aparelho.</p><div class="form-error error hidden"></div><button class="btn yellow block" type="submit">Criar cartão</button></form>');}
function accessModal(){showModal('Acesse seu cartão','<p class="small muted" style="margin-bottom:14px">Use o código que você guardou. Se perdeu o código, peça um novo ao estabelecimento.</p><form data-form="access" class="stack">'+field('Código de acesso','code','','text','required autocomplete="off" spellcheck="false" maxlength="64"')+'<div class="error form-error hidden"></div><button class="btn yellow block" type="submit">Acessar cartão</button></form>');}
function codeModal(code,heading='Seu código de acesso'){showModal(heading,'<div class="stack"><p class="small muted">Guarde este código em um local seguro. Ele permite acessar o cartão em outro navegador ou celular. Não compartilhe publicamente.</p><div class="codebox" id="access-code">'+esc(code)+'</div>'+btn('Copiar código','copy-code','yellow block')+(!isAdminPage&&customer?btn('Mostrar meu QR Code','my-qr','outline block'):'')+btn('Fechar','close','outline block')+'</div>');}
function loginForm(initial=false){document.title='Viralize Fidelidade · Administração';app.innerHTML='<div class="login-page"><section class="login-card"><div class="login-brand"><span class="bolt">ϟ</span> Viralize Fidelidade</div><h1>Área do estabelecimento</h1><p class="small muted">Gerencie clientes, selos e recompensas.</p><form class="stack" data-form="login">'+(initial?'<div class="notice">Primeiro acesso: use as credenciais iniciais fornecidas pela Viralize e a chave privada de instalação.</div>':'')+field('Login','username','','text','required autocomplete="username"')+field('Senha','password','','password','required autocomplete="current-password"')+(initial?field('Chave privada de instalação','setupKey','','password','required autocomplete="off"'):'')+'<div class="form-error error hidden"></div><button type="submit" class="btn yellow block">Entrar no painel</button><a class="small muted" href="/" style="text-align:center">← Voltar ao cartão</a></form></section></div>';}
function shell(content,title){
  const navs=[['customers','▦','Clientes'],['settings','✦','Personalização'],['profile','●','Meu perfil']];
  document.title='Viralize Fidelidade · '+title;
  app.innerHTML='<div class="admin-shell"><aside class="sidebar"><div class="sidebar-brand"><span class="bolt">ϟ</span><div><div class="sidebar-title">Viralize</div><div class="sidebar-sub">FIDELIDADE</div></div></div><nav><div class="nav-title">GERENCIAMENTO</div>'+navs.map(([key,icon,label])=>'<button class="nav-btn '+(tab===key?'active':'')+'" data-action="tab" data-tab="'+key+'" '+(admin.mustChange&&key!=='profile'?'disabled':'')+'><span class="nav-icon">'+icon+'</span>'+label+'</button>').join('')+'</nav><div class="sidebar-foot"><div class="sidebar-profile row"><div class="avatar">'+(image(admin.avatar,'')||esc(initials(admin.displayName)))+'</div><div style="min-width:0"><b>'+esc(admin.displayName)+'</b><div class="small">'+esc(admin.username)+'</div></div></div><button class="nav-btn" data-action="logout">↪ Sair do painel</button></div></aside><main class="admin-main"><header class="topbar"><h2>'+esc(title)+'</h2><div class="row"><a href="/" target="_blank" rel="noopener" class="btn outline smallbtn">Ver site ↗</a>'+btn('QR Code','show-qr','outline smallbtn')+''+btn('Sair','logout','light smallbtn')+'</div></header><div class="workspace">'+content+'</div></main></div>';
}
const statusLabels={active:'Ativos',archived:'Arquivados',trash:'Lixeira'};
const heading=(title,sub,action='')=>'<div class="page-heading"><div><h1>'+title+'</h1><p>'+sub+'</p></div>'+action+'</div>';
function stat(value,label,icon){return '<div class="stat"><div class="between"><span class="stat-label">'+label+'</span><span class="stat-icon">'+icon+'</span></div><div class="stat-value">'+(value||0)+'</div></div>';}
function renderCustomers(){
  const stats=Object.fromEntries((listData?.stats||[]).map(s=>[s.status,s]));const active=stats.active||{},archived=stats.archived||{},trash=stats.trash||{};
  const rows=(listData?.customers||[]).map(c=>{
    const pct=Math.min(100,c.points/config.goal*100);const attrs='data-id="'+esc(c.id)+'"';
    return '<article class="customer-row"><div class="row"><div class="avatar">'+esc(initials(c.name))+'</div><div style="min-width:0"><div class="name">'+esc(c.name)+'</div><div class="number">'+esc(displayPhone(c.phone))+'</div></div></div><div><div class="between small strong"><span>'+c.points+' / '+config.goal+' selos</span><span>'+c.redemptions+' resg.</span></div><div class="mini-progress"><i style="width:'+pct+'%"></i></div></div><div class="customer-actions">'+(listStatus==='active'?btn('− selo','customer-action','outline smallbtn',attrs+' data-op="remove" '+(!c.points?'disabled':''))+btn('+ selo','customer-action','yellow smallbtn',attrs+' data-op="add" '+(c.points>=config.goal?'disabled':''))+btn('Resgatar','customer-action','smallbtn',attrs+' data-op="redeem" '+(c.points<config.goal?'disabled':'')):'')+btn('Detalhes','customer-detail','outline smallbtn',attrs)+'</div></article>';
  }).join('');
  const tabs=Object.keys(statusLabels).map(s=>'<button class="tab '+(s===listStatus?'active':'')+'" data-action="list-status" data-status="'+s+'">'+statusLabels[s]+' ('+(stats[s]?.n||0)+')</button>').join('');
  const bulk=listStatus==='trash'?btn('Restaurar todos','bulk','outline smallbtn','data-op="restore"')+btn('Esvaziar lixeira','bulk','danger smallbtn','data-op="purge"'):listStatus==='archived'?btn('Desarquivar todos','bulk','outline smallbtn','data-op="restore"')+btn('Enviar todos à lixeira','bulk','danger smallbtn','data-op="trash"'):btn('Arquivar todos','bulk','outline smallbtn','data-op="archive"')+btn('Enviar todos à lixeira','bulk','danger smallbtn','data-op="trash"');
  shell(heading('Clientes','Gerencie os cartões e registre as compras do seu estabelecimento.','<div class="customer-heading-actions">'+btn('▦ Ler QR Code','scan-qr','yellow')+btn('+ Novo cliente','new-customer','outline')+'</div>')+'<div class="stat-grid">'+stat(active.n,'Clientes ativos','♟')+stat(active.points,'Selos em aberto','✓')+stat((active.redemptions||0)+(archived.redemptions||0)+(trash.redemptions||0),'Resgates registrados','★')+stat((archived.n||0)+(trash.n||0),'Arquivados e lixeira','▤')+'</div><section class="panel"><div class="tabs">'+tabs+'</div><form class="searchbar" data-form="search"><input type="search" name="query" value="'+esc(query)+'" placeholder="Buscar nome ou WhatsApp" aria-label="Buscar clientes"><button class="btn outline" type="submit">Buscar</button>'+btn('Atualizar','refresh-list','light')+'</form><div class="bulk">'+bulk+'</div><div class="customer-list">'+(rows||'<div class="empty">Nenhum cliente nesta lista. '+(listStatus==='active'?'Cadastre um cliente ou compartilhe o link do cartão.':'')+'</div>')+'</div><div class="page-buttons">'+btn('Anterior','page','outline smallbtn','data-dir="-1" '+(offset<=0?'disabled':''))+'<span class="small muted">'+(listData?.total?offset+1:0)+'–'+Math.min(offset+50,listData?.total||0)+' de '+(listData?.total||0)+'</span>'+btn('Próxima','page','outline smallbtn','data-dir="1" '+(offset+50>=(listData?.total||0)?'disabled':''))+'</div></section>','Clientes');
}
async function loadCustomers(){const serial=++requestSerial;const data=await api('/admin/customers?status='+listStatus+'&q='+encodeURIComponent(query)+'&offset='+offset);if(serial!==requestSerial||tab!=='customers')return;listData=data;if(offset>0&&offset>=data.total){offset=Math.max(0,Math.floor((data.total-1)/50)*50);return loadCustomers()}renderCustomers();}
function customerModal(c=null){
  showModal(c?'Editar cliente':'Novo cliente','<form data-form="'+(c?'edit-customer':'new-customer')+'" data-id="'+esc(c?.id||'')+'" class="stack">'+field('Nome','name',c?.name||'','text','required maxlength="100"')+field('WhatsApp com DDD','phone',c?.phone||'','tel','required maxlength="24" placeholder="(85) 99999-9999"')+'<div class="form-error error hidden"></div><button class="btn yellow block" type="submit">'+(c?'Salvar alterações':'Cadastrar cliente')+'</button></form>');
}
function customerDetail(id){const c=listData.customers.find(x=>x.id===id);if(!c)return;const attrs='data-id="'+esc(id)+'"';
 showModal(c.name,'<div class="stack"><p class="small muted">'+esc(displayPhone(c.phone))+' · '+statusLabels[c.status]+'</p><div class="notice">'+c.points+' de '+config.goal+' selos · '+c.redemptions+' recompensas resgatadas</div>'+(c.status==='active'?'<div class="two-cols">'+btn('Adicionar selo','customer-action','yellow',attrs+' data-op="add" '+(c.points>=config.goal?'disabled':''))+btn('Remover selo','customer-action','outline',attrs+' data-op="remove" '+(!c.points?'disabled':''))+'</div>'+btn('Registrar resgate','customer-action','',attrs+' data-op="redeem" '+(c.points<config.goal?'disabled':''))+btn('Gerar novo código de acesso','customer-action','outline',attrs+' data-op="code"'):'')+btn('Editar cadastro','edit-customer','outline',attrs)+btn('Ver histórico','customer-history','outline',attrs)+(c.status==='active'?btn('Arquivar cliente','customer-action','outline',attrs+' data-op="archive"'):'')+(c.status!=='active'?btn('Restaurar cliente','customer-action','outline',attrs+' data-op="restore"'):'')+(c.status==='trash'?btn('Apagar definitivamente','customer-action','danger',attrs+' data-op="purge"'):btn('Mover para lixeira','customer-action','danger',attrs+' data-op="trash"'))+'</div>');
}
const palette=['#FFFFFF','#F7F7F4','#EDE9E3','#D8D8D8','#A8A8A8','#6B7280','#333333','#171717','#000000','#FFD600','#F59E0B','#FF7A00','#F97316','#DC2626','#B91C1C','#F472B6','#DB2777','#A855F7','#7C3AED','#4F46E5','#2563EB','#0EA5E9','#06B6D4','#14B8A6','#10B981','#16A34A','#84CC16','#A3E635','#92400E','#8B5E3C','#F4B8A5','#FDE68A'];
const colorDefs=[['background','Fundo da página'],['foreground','Texto da página'],['card','Fundo do cartão'],['cardText','Texto do cartão'],['button','Cor dos botões'],['buttonText','Texto dos botões'],['stamp','Cor dos selos']];
function colorPicker([key,label]){return '<div class="color-field"><div class="between"><span class="color-label">'+label+'</span><span class="tiny muted" id="value-'+key+'">'+esc(draft[key])+'</span></div><div class="palette" data-palette="'+key+'">'+palette.map(v=>'<button type="button" title="'+v+'" aria-label="'+label+' '+v+'" data-action="color" data-key="'+key+'" data-value="'+v+'" class="swatch '+(v.toUpperCase()===draft[key].toUpperCase()?'selected':'')+'" style="--color:'+v+'"></button>').join('')+'<input aria-label="Cor personalizada: '+label+'" class="custom-color" type="color" data-color="'+key+'" value="'+esc(draft[key])+'"></div></div>';}
const imageField=(key,label,value)=>'<div class="field"><span>'+label+'</span><div class="image-upload"><div class="image-preview" data-image-preview="'+key+'">'+(image(value,'')||'▧')+'</div><div><label class="upload-btn">Escolher imagem<input type="file" accept="image/*,.heic,.heif,.tif,.tiff,.avif,.bmp,.gif,.svg,.jpe,.jfif" data-image="'+key+'"></label> '+btn('Remover','remove-image','outline smallbtn','data-key="'+key+'"')+'<div class="tiny muted" style="margin-top:5px">Escolha uma foto. O sistema converte e otimiza automaticamente, inclusive HEIC do iPhone.</div></div></div></div>';
function statusControls(key){const s=draft[key];return '<div class="section-status"><span class="status-pill '+(s==='archived'?'archive':s==='trash'?'trash':'')+'">'+({active:'Visível',archived:'Arquivado',trash:'Na lixeira'}[s])+'</span>'+(s==='active'?btn('Arquivar','section-state','outline smallbtn','data-key="'+key+'" data-value="archived"'):'')+(s!=='active'?btn('Restaurar','section-state','outline smallbtn','data-key="'+key+'" data-value="active"'):'')+(s==='trash'?btn('Apagar de vez','section-state','danger smallbtn','data-key="'+key+'" data-value="purge"'):btn('Mover à lixeira','section-state','danger smallbtn','data-key="'+key+'" data-value="trash"'))+'</div>';}
const panel=(title,sub,content)=>'<section class="panel"><div class="panel-heading"><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+content+'</section>';
function renderSettings(){
 const html=heading('Personalize seu cartão','Crie a identidade do seu estabelecimento. As mudanças aparecem no cartão publicado após salvar.')+'<div class="setting-grid"><form data-form="settings" class="settings-fields">'+
 panel('Identidade','Nome e logo exibidos no topo da página.',field('Nome do estabelecimento','businessName',draft.businessName,'text','required maxlength="100"')+imageField('logo','Logo do estabelecimento',draft.logo))+
 panel('Cartão e recompensa','Defina quantas compras o cliente precisa e o que vai ganhar.','<div class="stack">'+field('Quantidade de selos para resgate','goal',draft.goal,'number','required min="2" max="30" step="1"')+'<p class="tiny muted">Alterar a meta não zera os selos existentes.</p>'+field('Nome do item gratuito','rewardName',draft.rewardName,'text','maxlength="120"')+imageField('rewardImage','Foto da recompensa',draft.rewardImage)+'</div>'+statusControls('rewardStatus'))+
 panel('Informações do produto','Texto abaixo da recompensa.','<div class="stack">'+field('Título','productTitle',draft.productTitle,'text','maxlength="120"')+'<label class="field">Descrição<textarea name="productDescription" maxlength="1500">'+esc(draft.productDescription)+'</textarea></label></div>'+statusControls('productStatus'))+
 panel('Contatos e endereço','O cliente poderá abrir o WhatsApp diretamente.','<div class="stack"><label class="field">Endereço<textarea name="address" maxlength="300" placeholder="Rua, número, bairro e cidade">'+esc(draft.address)+'</textarea></label>'+field('WhatsApp comercial','whatsapp',draft.whatsapp,'tel','placeholder="(85) 99999-9999" maxlength="24"')+'</div>'+statusControls('contactStatus'))+
 panel('Aparência','Escolha as cores nas bolinhas ou selecione uma cor personalizada.','<div class="stack">'+colorDefs.map(colorPicker).join('')+'<label class="field">Fonte<select name="font">'+Object.keys(fonts).map(k=>'<option value="'+k+'" '+(k===draft.font?'selected':'')+'>'+({system:'Moderna (padrão)',rounded:'Arredondada',serif:'Elegante com serifa',mono:'Monoespaçada',classic:'Clássica',compact:'Compacta'}[k])+'</option>').join('')+'</select></label><button type="button" class="btn outline" data-action="reset-theme">Restaurar cores e fonte padrão</button></div>')+
 '<div class="savebar"><span class="small muted">Alterações aplicadas ao clicar em salvar.</span><button class="btn yellow" type="submit">Salvar personalização</button></div><div class="form-error error hidden"></div></form><aside class="preview-shell"><h3>Prévia do cartão</h3><div id="preview" class="preview"></div></aside></div>';
 shell(html,'Personalização');updatePreview();
}
function updatePreview(){const el=app.querySelector('#preview');if(el){el.setAttribute('style',theme(draft));el.innerHTML=publicContent(draft,{name:'Cliente',points:Math.min(7,Math.max(2,Number(draft.goal)||10)-1)},true);}}
function syncDraft(form){if(!form)return;for(const [k,v] of new FormData(form).entries()){if(k in draft&&typeof v==='string')draft[k]=k==='goal'?Number(v):v;}}
function updateColor(key,value){if(!draft||!/^#[a-f0-9]{6}$/i.test(value))return;draft[key]=value.toUpperCase();const el=app.querySelector('[data-palette="'+key+'"]');if(el){el.querySelectorAll('.swatch').forEach(b=>b.classList.toggle('selected',b.dataset.value===draft[key]));el.querySelector('input').value=draft[key];}const label=app.querySelector('#value-'+key);if(label)label.textContent=draft[key];updatePreview();}
function renderProfile(){
 profileDraft={...admin};shell(heading('Meu perfil','Atualize seus dados de acesso e a foto do administrador.')+'<form data-form="profile" class="profile-panel">'+(admin.mustChange?'<div class="notice" style="margin-bottom:18px">Por segurança, altere a senha padrão antes de usar o painel.</div>':'')+panel('Dados do administrador','', '<div class="stack">'+imageField('avatar','Foto do perfil',admin.avatar)+field('Nome de exibição','displayName',admin.displayName,'text','required maxlength="100"')+field('Login','username',admin.username,'text','required minlength="3" maxlength="60" autocomplete="username"')+'</div>')+panel('Senha de acesso','Informe a senha atual para alterar o login ou a senha.','<div class="stack">'+field('Senha atual','currentPassword','','password','autocomplete="current-password" '+(admin.mustChange?'required':''))+field('Nova senha','newPassword','','password','minlength="6" maxlength="200" autocomplete="new-password" '+(admin.mustChange?'required':''))+'<span class="tiny muted">Mínimo de 6 caracteres. Deixe em branco para manter a senha atual.</span>'+field('Confirmar nova senha','confirmPassword','','password','autocomplete="new-password" maxlength="200"')+'</div>')+'<div class="form-error error hidden" style="margin:10px 0"></div><button class="btn yellow" type="submit">Salvar perfil</button></form>','Meu perfil');
}
async function openTab(next){if(admin.mustChange&&next!=='profile')return;if(tab==='settings'&&draft&&JSON.stringify(draft)!==JSON.stringify(config)&&next!=='settings'&&!confirm('Sair sem salvar as alterações de personalização?'))return;tab=next;if(tab==='profile')renderProfile();else if(tab==='settings'){draft=structuredClone(config);renderSettings()}else{await loadCustomers()}}
async function enterAdmin(){const j=await api('/admin/session');admin=j.admin;if(!admin){const s=await api('/admin/setup');loginForm(s.initial);return}if(admin.mustChange){tab='profile';renderProfile();return}config=(await api('/admin/settings')).settings;tab='customers';await loadCustomers();}
// A imagem original é decodificada no aparelho e convertida para um formato web.
const loadedScripts=new Map();
function loadScript(url){
 if(!loadedScripts.has(url))loadedScripts.set(url,new Promise((resolve,reject)=>{
  const el=document.createElement('script');el.src=url;el.onload=resolve;el.onerror=()=>{el.remove();loadedScripts.delete(url);reject(new Error('Biblioteca de conversão indisponível. Confira o comando de build.'))};document.head.append(el);
 }));
 return loadedScripts.get(url);
}
async function nativeImage(blob){
 if(typeof createImageBitmap==='function'){
  try{return await createImageBitmap(blob,{imageOrientation:'from-image'});}catch{}
 }
 const url=URL.createObjectURL(blob);
 try{
  const im=new Image();await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(new Error('Imagem não reconhecida.'));im.src=url;});
  return im;
 }finally{URL.revokeObjectURL(url)}
}
async function tiffImage(file){
 await loadScript('/vendor/pako.js');await loadScript('/vendor/utif.js');
 const buf=await file.arrayBuffer(),ifds=window.UTIF.decode(buf),first=ifds[0];
 if(!first)throw new Error('Não foi possível abrir o TIFF.');
 const width=first.t256?.[0],height=first.t257?.[0];
 if(!width||!height||width*height>45000000)throw new Error('Imagem TIFF muito grande.');
 window.UTIF.decodeImage(buf,first);const rgba=window.UTIF.toRGBA8(first);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba),width,height),0,0);return canvas;
}
async function decodePhoto(file){
 try{return await nativeImage(file)}catch{}
 const name=(file.name||'').toLowerCase(),type=(file.type||'').toLowerCase();
 const header=new Uint8Array(await file.slice(0,24).arrayBuffer());
 const tiff=/\.tiff?$/.test(name)||type.includes('tiff')||(header[0]===73&&header[1]===73&&header[2]===42)||(header[0]===77&&header[1]===77&&header[3]===42);
 if(tiff)return tiffImage(file);
 // HEIF/HEIC também é identificado pela assinatura, mesmo sem extensão/MIME.
 const marker=String.fromCharCode(...header.slice(4,12));
 if(/\.hei[cf]$/.test(name)||/hei[cf]/.test(type)||marker.startsWith('ftyp')){
  const {heicTo,isHeic}=await import('/vendor/heic/heic-to.js');
  if(await isHeic(file)){
   const converted=await heicTo({blob:file,type:'image/jpeg',quality:.86});
   return nativeImage(converted);
  }
 }
 throw new Error('Não foi possível abrir esta imagem. Confira se o arquivo é uma foto válida e tente novamente.');
}
async function fileToImage(file){
 if(!file||!file.size)throw new Error('Selecione uma foto válida.');
 if(file.size>30*1024*1024)throw new Error('A imagem excede 30 MB.');
 let source;
 try{source=await decodePhoto(file)}catch(err){console.warn('Falha ao decodificar imagem',err);throw new Error('Não consegui abrir essa foto. Tente outra imagem ou confira se o formato é válido.');}
 try{
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  if(!w||!h)throw new Error('Imagem inválida.');
  const canvas=document.createElement('canvas');let max=Math.min(900,Math.max(w,h));
  for(let attempt=0;attempt<7;attempt++){
   const scale=Math.min(1,max/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,canvas.width,canvas.height);
   for(const quality of [.88,.72,.56]){
    const data=canvas.toDataURL('image/webp',quality);
    if(safeImage(data)&&data.length<=350000)return data;
   }
   // Navegadores sem suporte a WebP exportam PNG; JPEG é alternativa para fotos.
   ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='source-over';
   const jpeg=canvas.toDataURL('image/jpeg',.75);
   if(safeImage(jpeg)&&jpeg.length<=350000)return jpeg;
   max*=.72;
  }
  throw new Error('Não foi possível otimizar essa imagem.');
 }finally{source.close?.()}
}
// Codificador QR Model 2 local (modo byte, correção L/M, versões 1 a 10).
// Não depende de CDN, pacote instalado ou requisição a terceiros.
function qrMatrix(text, forcedMask=null, levelOverride=null){
 const bytes=Array.from(new TextEncoder().encode(text));
 const blocksL=[null,[[26,19]],[[44,34]],[[70,55]],[[100,80]],[[134,108]],[[86,68],[86,68]],[[98,78],[98,78]],[[121,97],[121,97]],[[146,116],[146,116]],[[86,68],[86,68],[87,69],[87,69]]];
 const blocksM=[null,[[26,16]],[[44,28]],[[70,44]],[[50,32],[50,32]],[[67,43],[67,43]],[[43,27],[43,27],[43,27],[43,27]],[[49,31],[49,31],[49,31],[49,31]],[[60,38],[60,38],[61,39],[61,39]],[[58,36],[58,36],[58,36],[59,37],[59,37]],[[69,43],[69,43],[69,43],[69,43],[70,44]]];
 const centers=[null,[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
 let version=0,blocks,level;
 for(const candidate of (levelOverride?[levelOverride]:['M','L'])){
  const table=candidate==='M'?blocksM:blocksL;
  for(let v=1;v<=10;v++){
   const capacity=table[v].reduce((sum,p)=>sum+p[1],0)*8;
   if(4+(v<10?8:16)+bytes.length*8<=capacity){version=v;blocks=table[v];level=candidate;break;}
  }
  if(version)break;
 }
 if(!version)throw new Error('O endereço é longo demais para gerar o QR Code.');
 const capacity=blocks.reduce((sum,p)=>sum+p[1],0)*8,bits=[];
 const append=(value,len)=>{for(let i=len-1;i>=0;i--)bits.push((value>>>i)&1);};
 append(4,4);append(bytes.length,version<10?8:16);for(const b of bytes)append(b,8);
 append(0,Math.min(4,capacity-bits.length));while(bits.length%8)bits.push(0);
 let pad=0;while(bits.length<capacity){append(pad++%2===0?236:17,8);}
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((n,b)=>(n<<1)|b,0));
 // Reed-Solomon no campo GF(256), com polinômio primitivo 0x11D.
 const exp=Array(512).fill(0),log=Array(256).fill(0);
 for(let i=0,x=1;i<255;i++){exp[i]=x;log[x]=i;x<<=1;if(x&256)x^=285;}for(let i=255;i<512;i++)exp[i]=exp[i-255];
 const mul=(a,b)=>a&&b?exp[log[a]+log[b]]:0;
 function remainder(words,degree){
  let gen=[1];
  for(let i=0;i<degree;i++){const next=Array(gen.length+1).fill(0);for(let j=0;j<gen.length;j++){next[j]^=gen[j];next[j+1]^=mul(gen[j],exp[i]);}gen=next;}
  const result=words.concat(Array(degree).fill(0));
  for(let i=0;i<words.length;i++){const k=result[i];if(k)for(let j=0;j<gen.length;j++)result[i+j]^=mul(gen[j],k);}
  return result.slice(words.length);
 }
 const chunks=[],checks=[];let at=0;
 for(const [total,count] of blocks){const part=data.slice(at,at+count);at+=count;chunks.push(part);checks.push(remainder(part,total-count));}
 const code=[];
 for(const group of [chunks,checks])for(let i=0;i<Math.max(...group.map(x=>x.length));i++)for(const chunk of group)if(i<chunk.length)code.push(chunk[i]);
 const n=17+version*4;
 const bch=(value,shift,poly)=>{let r=value<<shift;const degree=Math.floor(Math.log2(poly));while(r&&Math.floor(Math.log2(r))>=degree)r^=poly<<(Math.floor(Math.log2(r))-degree);return (value<<shift)|r;};
 const masks=[
  (r,c)=>(r+c)%2===0,(r,c)=>r%2===0,(r,c)=>c%3===0,(r,c)=>(r+c)%3===0,
  (r,c)=>(Math.floor(r/2)+Math.floor(c/3))%2===0,
  (r,c)=>(r*c)%2+(r*c)%3===0,(r,c)=>((r*c)%2+(r*c)%3)%2===0,
  (r,c)=>((r*c)%3+(r+c)%2)%2===0
 ];
 function draw(mask){
  const m=Array.from({length:n},()=>Array(n).fill(null));
  const set=(r,c,v)=>{if(r>=0&&r<n&&c>=0&&c<n)m[r][c]=!!v;};
  // Os três padrões de localização incluem uma borda branca.
  for(const [row,col] of [[3,3],[3,n-4],[n-4,3]])for(let dr=-4;dr<=4;dr++)for(let dc=-4;dc<=4;dc++){
   const d=Math.max(Math.abs(dr),Math.abs(dc));set(row+dr,col+dc,d!==2&&d!==4);
  }
  for(const row of centers[version])for(const col of centers[version]){
   if(m[row][col]!==null)continue;
   for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)set(row+dr,col+dc,Math.max(Math.abs(dr),Math.abs(dc))!==1);
  }
  for(let i=8;i<n-8;i++){if(m[6][i]===null)set(6,i,i%2===0);if(m[i][6]===null)set(i,6,i%2===0);}
  const format=bch(((level==='L'?1:0)<<3)|mask,10,0x537)^0x5412;
  for(let i=0;i<15;i++){
   const bit=(format>>>i)&1;
   set(i<6?i:i<8?i+1:n-15+i,8,bit);
   set(8,i<8?n-i-1:i===8?7:14-i,bit);
  }
  set(n-8,8,true);
  if(version>=7){const vb=bch(version,12,0x1f25);for(let i=0;i<18;i++){const bit=(vb>>>i)&1,a=n-11+(i%3),b=Math.floor(i/3);set(b,a,bit);set(a,b,bit);}}
  let bitIndex=0,up=true;
  for(let right=n-1;right>0;right-=2){
   if(right===6)right--;
   for(let v=0;v<n;v++){
    const row=up?n-1-v:v;
    for(const col of [right,right-1])if(m[row][col]===null){
     const bit=bitIndex<code.length*8?((code[bitIndex>>3]>>>(7-bitIndex%8))&1):0;bitIndex++;
     set(row,col,!!bit!==masks[mask](row,col));
    }
   }
   up=!up;
  }
  return m;
 }
 function score(m){
  let points=0,dark=0;
  for(let axis=0;axis<2;axis++)for(let i=0;i<n;i++){
   const row=axis?m.map(r=>r[i]):m[i];let run=1;
   for(let j=0;j<n;j++){
    if(!axis&&row[j])dark++;
    if(j===0)continue;
    if(row[j]===row[j-1])run++;else{if(run>=5)points+=run-2;run=1;}
   }
   if(run>=5)points+=run-2;
   const s=row.map(v=>v?'1':'0').join('');
   for(let j=0;j<=n-11;j++)if(s.slice(j,j+11)==='00001011101'||s.slice(j,j+11)==='10111010000')points+=40;
  }
  for(let r=0;r<n-1;r++)for(let c=0;c<n-1;c++)if(m[r][c]===m[r+1][c]&&m[r][c]===m[r][c+1]&&m[r][c]===m[r+1][c+1])points+=3;
  points+=Math.floor(Math.abs(dark*100/(n*n)-50)/5)*10;return points;
 }
 let selected=forcedMask??0,best=Infinity,matrix;
 for(const k of forcedMask===null?[0,1,2,3,4,5,6,7]:[forcedMask]){const candidate=draw(k),p=score(candidate);if(p<best){matrix=candidate;selected=k;best=p;}}
 return {matrix,version,mask:selected,level};
}

// QR individual do cartão: somente o UUID público do cadastro, nunca o código
// de recuperação. O servidor exige sessão administrativa para consultar/marcar.
const CARD_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cardQrPayload(id){return 'VF1:'+id.toLowerCase();}
function shortCardCode(id){return id.replace(/-/g,'').slice(-8).toUpperCase();}
function validScanCode(raw,fromCamera=false){
 const value=String(raw||'').trim();
 if(/^VF1:/i.test(value))return CARD_ID.test(value.slice(4))?value:'';
 if(fromCamera)return '';
 return CARD_ID.test(value)||/^[a-f0-9]{8}$/i.test(value)?value:'';
}
function qrPng(text,scale=24){
 const {matrix}=qrMatrix(text),n=matrix.length,quiet=4,canvas=document.createElement('canvas');
 canvas.width=canvas.height=(n+quiet*2)*scale;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(matrix[y][x])ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale);
 return canvas.toDataURL('image/png');
}
function showCustomerQr(){
 if(!customer||!CARD_ID.test(customer.id))throw new Error('Acesse seu cartão antes de mostrar o QR Code.');
 const code=shortCardCode(customer.id),data=qrPng(cardQrPayload(customer.id));
 showModal('Meu QR Code','<div class="stack qr-customer"><p class="small muted">Mostre este QR Code ao atendente quando realizar uma compra.</p><div class="qr-customer-image"><img alt="QR Code do cartão de '+esc(customer.name)+'" src="'+data+'"></div><div class="qr-customer-id"><strong>'+esc(customer.name)+'</strong><span>Código do cartão: <b id="short-card-code">'+esc(code)+'</b></span></div>'+btn('Copiar código do cartão','copy-card-code','outline block')+btn('Voltar ao cartão','close','yellow block')+'<p class="tiny muted">O estabelecimento precisa confirmar sua compra. Este QR Code não permite adicionar selos por conta própria.</p></div>');
}
let scanSession=null,scanReview=null,scanLookupBusy=false;
function scanStatus(msg,kind=''){
 const el=modal.querySelector('#scan-status');
 if(el){el.textContent=msg;el.className='scan-status '+kind;}
}
function stopScanner(){
 const state=scanSession;
 if(!state)return;
 scanSession=null;state.active=false;
 if(state.raf)cancelAnimationFrame(state.raf);
 if(state.stream)for(const track of state.stream.getTracks())track.stop();
 if(state.video){state.video.pause();state.video.srcObject=null;}
}
modal.addEventListener('close',()=>{stopScanner();scanReview=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&scanSession){stopScanner();scanStatus('Câmera pausada. Toque em Abrir câmera para continuar.');}});
async function getQrDecoder(){
 let detector=null;
 try{
  if(typeof window.BarcodeDetector==='function'){
   const supported=typeof window.BarcodeDetector.getSupportedFormats==='function'?await window.BarcodeDetector.getSupportedFormats():['qr_code'];
   if(supported.includes('qr_code'))detector=new window.BarcodeDetector({formats:['qr_code']});
  }
 }catch{}
 // Chrome/Android pode usar leitura nativa; Safari e navegadores sem API
 // usam jsQR, distribuído junto aos arquivos do Worker durante o build.
 if(!detector){
  await loadScript('/vendor/jsqr.js');
  if(typeof window.jsQR!=='function')throw new Error('Leitor indisponível. Use o código do cartão ou confira o build.');
 }else if(typeof window.jsQR!=='function'){
  loadScript('/vendor/jsqr.js').catch(()=>{});
 }
 return {detector};
}
function qrCanvas(source,max=960){
 const w=source.videoWidth||source.naturalWidth||source.width,h=source.videoHeight||source.naturalHeight||source.height;
 if(!w||!h)return null;
 const ratio=Math.min(1,max/Math.max(w,h)),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
 canvas.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0,canvas.width,canvas.height);
 return canvas;
}
async function decodeQrCanvas(canvas,decoder){
 if(!canvas)return '';
 if(decoder.detector){
  try{const found=await decoder.detector.detect(canvas);if(found?.length)return found[0].rawValue||'';}catch{}
 }
 if(typeof window.jsQR==='function'){
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  const found=window.jsQR(pixels.data,canvas.width,canvas.height,{inversionAttempts:'attemptBoth'});
  return found?.data||'';
 }
 return '';
}
function showScanner(){
 stopScanner();scanReview=null;
 showModal('Ler QR Code do cliente','<div class="stack" data-scanner><p class="small muted">Aponte a câmera para o QR Code que aparece no cartão do cliente.</p><div class="scan-camera"><video id="scan-video" playsinline muted autoplay aria-label="Câmera para ler o cartão"></video><div class="scan-target" aria-hidden="true"></div><span class="scan-camera-label">Posicione o QR Code no centro</span></div><p id="scan-status" class="scan-status" role="status">Preparando leitor…</p><div class="scan-options">'+btn('Abrir câmera','scan-camera','outline')+'<label class="btn outline scan-upload">Ler de uma foto<input type="file" accept="image/*" data-scan-image></label></div><form data-form="scan-code" class="stack scan-form">'+field('Código do cartão (alternativa à câmera)','code','','text','required maxlength="100" placeholder="Ex.: A1B2C3D4" autocomplete="off" autocapitalize="characters"')+'<button class="btn yellow block" type="submit">Buscar cartão</button></form></div>');
 startScanCamera();
}
async function startScanCamera(){
 stopScanner();
 const panel=modal.querySelector('[data-scanner]'),video=modal.querySelector('#scan-video');
 if(!panel||!video||!modal.open)return;
 if(!navigator.mediaDevices?.getUserMedia){scanStatus('Câmera indisponível neste navegador. Use uma foto ou digite o código do cartão.','warn');return;}
 const state={active:true,video,stream:null,raf:0,last:0};scanSession=state;
 scanStatus('Permita o acesso à câmera para ler o cartão.');
 try{
  const mediaPromise=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
  // Ao fechar o modal durante o pedido de permissão, libere a câmera assim que for concedida.
  mediaPromise.then(stream=>{if(!state.active)for(const track of stream.getTracks())track.stop();}).catch(()=>{});
  const stream=await mediaPromise;
  if(!state.active||!panel.isConnected||!modal.open){for(const track of stream.getTracks())track.stop();return;}
  state.stream=stream;video.srcObject=stream;video.muted=true;video.setAttribute('playsinline','');await video.play();
  if(!state.active)return;
  const decoder=await getQrDecoder();if(!state.active)return;
  scanStatus('Câmera ativa. Aproxime o QR Code e mantenha firme.');
  async function frame(time){
   if(!state.active||scanSession!==state||!modal.open)return;
   if(time-state.last>180&&video.readyState>=2){
    state.last=time;
    try{
     const raw=await decodeQrCanvas(qrCanvas(video),decoder);
     if(!state.active)return;
     if(raw){
      const code=validScanCode(raw,true);
      if(code){await lookupScannedCard(code);return;}
      scanStatus('Este QR Code não é um cartão Viralize. Mostre o QR do cliente.','warn');
     }
    }catch{if(state.active)scanStatus('Mantenha o QR Code visível e tente novamente.','warn');}
   }
   if(state.active)state.raf=requestAnimationFrame(frame);
  }
  state.raf=requestAnimationFrame(frame);
 }catch(err){
  if(!state.active)return;
  stopScanner();
  const message=err?.name==='NotAllowedError'?'Permissão da câmera negada. Autorize a câmera nas configurações do navegador ou use uma foto.':err?.name==='NotFoundError'?'Nenhuma câmera encontrada. Use uma foto ou digite o código.':'Não foi possível iniciar o leitor. Use a foto ou o código do cartão.';
  scanStatus(message,'warn');
 }
}
async function lookupScannedCard(raw){
 const panel=modal.querySelector('[data-scanner]');
 if(!panel||!modal.open||scanLookupBusy)return;
 const code=validScanCode(raw);
 if(!code){scanStatus('Código inválido. Digite o código de 8 caracteres mostrado no cartão.','warn');return;}
 scanLookupBusy=true;stopScanner();scanStatus('Encontrando o cartão…');
 try{
  const j=await api('/admin/scan','POST',{code});
  if(!panel.isConnected||!modal.open)return;
  showScanReview(j);
 }catch(err){if(panel.isConnected&&modal.open)scanStatus(err.message+' Tente novamente.','warn');}
 finally{scanLookupBusy=false;}
}
async function scanPhoto(file){
 const panel=modal.querySelector('[data-scanner]');if(!panel||!file)return;
 stopScanner();scanStatus('Lendo a imagem…');let source;
 try{
  if(file.size>30*1024*1024)throw new Error('A imagem excede 30 MB.');
  source=await decodePhoto(file);const decoder=await getQrDecoder();
  if(!panel.isConnected||!modal.open)return;
  const code=validScanCode(await decodeQrCanvas(qrCanvas(source,1500),decoder),true);
  if(!code){scanStatus('Não encontrei um QR Code válido. Use uma foto mais nítida ou o código de 8 caracteres.','warn');return;}
  await lookupScannedCard(code);
 }catch(err){if(panel.isConnected&&modal.open)scanStatus(err.message||'Não foi possível ler a foto.','warn');}
 finally{source?.close?.();}
}
function showScanReview(j){
 scanReview=j;const c=j.customer,complete=c.points>=j.goal;
 showModal('Confirmar compra','<div class="stack"><div class="scan-review-card"><div class="avatar scan-review-avatar">'+esc(initials(c.name))+'</div><div><h3>'+esc(c.name)+'</h3><p class="small muted">'+esc(displayPhone(c.phone))+'</p></div></div><div class="scan-balance"><span>Selos atuais</span><strong>'+c.points+' / '+j.goal+'</strong></div><div class="notice">'+(complete?'Cartão completo. Registre o resgate na lista de clientes antes de adicionar outro selo.':'Confira o nome e confirme a compra para adicionar 1 selo a este cartão.')+'</div>'+btn('Confirmar e adicionar +1 selo','scan-add','yellow block',complete?'disabled':'')+btn('Ler outro QR Code','scan-qr','outline block')+btn('Cancelar','close','outline block')+'</div>');
}
async function confirmScannedStamp(){
 const review=scanReview;if(!review)return;scanReview=null;
 const panel=modal.firstElementChild;
 try{
  const j=await api('/admin/scan/confirm','POST',{id:review.customer.id,expectedPoints:review.customer.points,updatedAt:review.customer.updatedAt});
  if(modal.open&&panel?.isConnected){
   showModal('Selo adicionado!','<div class="stack scan-success"><span class="scan-check" aria-hidden="true">✓</span><h3>'+esc(j.customer.name)+'</h3><p class="small muted">Compra confirmada. Cartão atualizado.</p><div class="scan-balance"><span>Saldo de selos</span><strong>'+j.customer.points+' / '+j.goal+'</strong></div>'+(j.customer.points>=j.goal?'<div class="notice">O cliente completou o cartão!</div>':'')+btn('Ler próximo cliente','scan-qr','yellow block')+btn('Fechar','close','outline block')+'</div>');
  }
  toast('Selo adicionado!');if(tab==='customers')await loadCustomers();
 }catch(err){
  if(modal.open&&panel?.isConnected)showModal('Não foi possível confirmar','<div class="stack"><p class="error">'+esc(err.message)+'</p>'+btn('Ler novamente','scan-qr','yellow block')+btn('Fechar','close','outline block')+'</div>');
  else toast(err.message);
 }
}

async function showQr(){
 const url=location.origin+'/';
 const data=qrPng(url);
 showModal('QR Code do estabelecimento','<div class="stack"><p class="small muted">O cliente aponta a câmera do celular para abrir o cartão. Imprima, coloque no balcão ou compartilhe digitalmente.</p><img alt="QR Code para acessar o cartão" src="'+data+'" style="width:260px;height:auto;margin:auto;border:1px solid #eee;border-radius:12px"><div class="codebox">'+esc(url)+'</div><a class="btn yellow block" href="'+data+'" download="qr-fidelidade.png">Baixar QR Code PNG</a>'+btn('Copiar link','copy-link','outline block')+'<p class="tiny muted">Grátis, sem cadastro e sem prazo de validade enquanto o endereço continuar funcionando.</p></div>');
}
let pendingUploads=0;
function setImage(key,value){if(tab==='profile')profileDraft[key]=value;else draft[key]=value;const prev=app.querySelector('[data-image-preview="'+key+'"]');if(prev)prev.innerHTML=image(value)||'▧';if(tab==='settings')updatePreview();}
document.addEventListener('input',e=>{const t=e.target;if(t.matches('[data-color]'))updateColor(t.dataset.color,t.value);else if(t.closest('[data-form="settings"]')&&t.name&&t.name in draft){draft[t.name]=t.name==='goal'?Number(t.value):t.value;updatePreview();}});
document.addEventListener('change',async e=>{const t=e.target;if(t.matches('[data-scan-image]')&&t.files?.[0]){const file=t.files[0];t.value='';await scanPhoto(file);return;}if(t.matches('[data-image]')&&t.files?.[0]){const file=t.files[0],key=t.dataset.image,form=t.closest('form');pendingUploads++;t.disabled=true;toast('Preparando a imagem…');try{const data=await fileToImage(file);if(!form?.isConnected){toast('A tela mudou. Selecione a imagem novamente.');return;}setImage(key,data);toast('Imagem pronta. Salve as alterações.')}catch(err){toast(err.message)}finally{pendingUploads--;t.value='';t.disabled=false}}});
async function doCustomerAction(id,op){
 let confirmValue;
 if(op==='redeem'&&!confirm('Confirmar a entrega da recompensa? Os selos necessários serão descontados.'))return;
 if(op==='remove'&&!confirm('Remover um selo deste cliente?'))return;
 if(op==='archive'&&!confirm('Arquivar este cliente? O cartão ficará indisponível até ser restaurado.'))return;
 if(op==='trash'&&!confirm('Enviar o cliente para a lixeira? Você poderá restaurá-lo.'))return;
 if(op==='purge'){confirmValue=prompt('Esta exclusão é irreversível. Digite APAGAR para confirmar.');if(confirmValue!=='APAGAR')return;}
 if(op==='code'&&!confirm('Gerar um novo código? O código anterior e o acesso nos aparelhos atuais deixarão de funcionar.'))return;
 const j=await api('/admin/customers/'+id+'/action','POST',{action:op,confirm:confirmValue});
 if(j.code){codeModal(j.code,'Novo código do cliente');return}
 closeModal();toast(({add:'Selo adicionado!',remove:'Selo removido.',redeem:'Recompensa resgatada!',archive:'Cliente arquivado.',trash:'Cliente enviado à lixeira.',restore:'Cliente restaurado.',purge:'Cliente apagado.'}[op]));await loadCustomers();
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const a=b.dataset.action,ds=b.dataset;
 if(['tab','color','section-state','close','edit-customer','customer-detail','register','access','new-customer','reset-theme','remove-image'].includes(a)===false)b.disabled=true;
 try{
  if(a==='close')closeModal();
  else if(a==='install-guide')showInstallGuide();
  else if(a==='close-install')closeInstall();
  else if(a==='install-native')await promptInstall();
  else if(a==='reload')location.reload();
  else if(a==='register')registerModal();
  else if(a==='access')accessModal();
  else if(a==='refresh'){await loadPublic();toast('Cartão atualizado.');}
  else if(a==='customer-code'){const j=await api('/customer/code');codeModal(j.code);}
  else if(a==='show-qr'){await showQr();}
  else if(a==='my-qr')showCustomerQr();
  else if(a==='scan-qr')showScanner();
  else if(a==='scan-camera')await startScanCamera();
  else if(a==='scan-add')await confirmScannedStamp();
  else if(a==='copy-card-code'){const el=modal.querySelector('#short-card-code');if(el){try{await navigator.clipboard.writeText(el.textContent);toast('Código copiado!')}catch{const range=document.createRange();range.selectNodeContents(el);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);toast('Código selecionado. Copie manualmente.');}}}
  else if(a==='copy-link'){const link=location.origin+'/';try{await navigator.clipboard.writeText(link);toast('Link do cartão copiado!')}catch{showModal('Link do cartão','<div class="codebox">'+esc(link)+'</div><p class="small muted">Copie o endereço para compartilhar com seus clientes.</p>')}}
  else if(a==='copy-code'){const code=modal.querySelector('#access-code').textContent;try{await navigator.clipboard.writeText(code);toast('Código copiado!')}catch{const range=document.createRange();range.selectNodeContents(modal.querySelector('#access-code'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);toast('Código selecionado. Copie manualmente.');}}
  else if(a==='customer-logout'){if(confirm('Sair do cartão? Tenha seu código de acesso para entrar novamente.')){await api('/customer/logout','POST');await loadPublic()}}
  else if(a==='logout'){await api('/admin/logout','POST');admin=null;draft=null;await enterAdmin();}
  else if(a==='tab'){await openTab(ds.tab)}
  else if(a==='refresh-list')await loadCustomers();
  else if(a==='list-status'){listStatus=ds.status;offset=0;query='';await loadCustomers()}
  else if(a==='page'){offset=Math.max(0,offset+Number(ds.dir)*50);await loadCustomers()}
  else if(a==='new-customer')customerModal();
  else if(a==='customer-detail')customerDetail(ds.id);
  else if(a==='edit-customer')customerModal(listData.customers.find(c=>c.id===ds.id));
  else if(a==='customer-action')await doCustomerAction(ds.id,ds.op);
  else if(a==='customer-history'){const j=await api('/admin/customers/'+ds.id+'/history');showModal('Histórico de fidelidade','<div class="history-list">'+(j.history.map(h=>'<div class="history-entry"><div><b>'+({add:'Selo adicionado',remove:'Selo removido',redeem:'Recompensa resgatada'}[h.action]||esc(h.action))+'</b><div class="tiny muted">'+esc(date(h.created_at))+'</div></div><div class="small">'+(h.delta>0?'+':'')+h.delta+' · saldo '+h.balance+'</div></div>').join('')||'<p class="muted">Nenhuma movimentação registrada.</p>')+'</div>'+btn('Voltar','customer-detail','outline block','data-id="'+esc(ds.id)+'" style="margin-top:15px"'))}
  else if(a==='bulk'){let confirmation;const op=ds.op;if(op==='purge'){confirmation=prompt('Apagar definitivamente TODOS os clientes da lixeira? Digite APAGAR.');if(confirmation!=='APAGAR')return}else if(!confirm('Aplicar esta ação a todos os clientes desta lista, inclusive fora da busca atual?'))return;await api('/admin/bulk','POST',{action:op,status:listStatus,confirm:confirmation});offset=0;toast('Ação realizada.');await loadCustomers()}
  else if(a==='color')updateColor(ds.key,ds.value);
  else if(a==='remove-image'){if(confirm('Remover esta imagem? Salve para aplicar.'))setImage(ds.key,'');}
  else if(a==='reset-theme'){if(confirm('Restaurar as cores e a fonte originais?')){syncDraft(app.querySelector('[data-form="settings"]'));Object.assign(draft,{background:'#F7F7F4',foreground:'#171717',card:'#191919',cardText:'#FFFFFF',button:'#FFD600',buttonText:'#181818',stamp:'#FFD600',font:'system'});renderSettings()}}
  else if(a==='section-state'){syncDraft(app.querySelector('[data-form="settings"]'));if(ds.value==='purge'){if(!confirm('Apagar definitivamente o conteúdo desta seção?'))return;const fields={rewardStatus:['rewardName','rewardImage'],productStatus:['productTitle','productDescription'],contactStatus:['address','whatsapp']}[ds.key];for(const f of fields)draft[f]='';draft[ds.key]='archived';}else draft[ds.key]=ds.value;renderSettings()}
 }catch(err){toast(err.message);if(err.status===401&&location.pathname.startsWith('/admin'))await enterAdmin().catch(failure)}finally{b.disabled=false;}
});
document.addEventListener('submit',async e=>{
 const f=e.target.closest('form[data-form]');if(!f)return;e.preventDefault();const op=f.dataset.form,b=f.querySelector('button[type="submit"]');if(pendingUploads&&(op==='settings'||op==='profile')){toast('Aguarde a imagem terminar de carregar.');return;}if(b?.disabled)return;if(b)b.disabled=true;clearError(f);const data=Object.fromEntries(new FormData(f));
 try{
  if(op==='register'||op==='access'){await api('/customer/'+op,'POST',data);closeModal();await loadPublic();if(op==='register'){const j=await api('/customer/code');codeModal(j.code,'Cartão criado! Guarde seu código.')}else toast('Cartão acessado!')}
  else if(op==='login'){await api('/admin/login','POST',data);await enterAdmin()}
  else if(op==='profile'){if(data.newPassword!==data.confirmPassword)throw new Error('As senhas não coincidem.');const j=await api('/admin/profile','POST',{...data,avatar:profileDraft.avatar});const initial=admin.mustChange;admin=j.admin;toast('Perfil salvo!');if(initial){config=(await api('/admin/settings')).settings;tab='customers';await loadCustomers()}else renderProfile()}
  else if(op==='scan-code'){await lookupScannedCard(data.code)}
  else if(op==='search'){query=data.query||'';offset=0;await loadCustomers()}
  else if(op==='new-customer'){const j=await api('/admin/customers','POST',data);closeModal();listStatus='active';query='';offset=0;await loadCustomers();codeModal(j.code,'Cliente cadastrado');}
  else if(op==='edit-customer'){await api('/admin/customers/'+f.dataset.id,'PUT',data);closeModal();toast('Cadastro atualizado.');await loadCustomers()}
  else if(op==='settings'){syncDraft(f);try{await createStoreIcons(draft)}catch(err){console.warn('Ícone padrão:',err);draft.icon192='';draft.icon512='';}const j=await api('/admin/settings','PUT',draft);config=j.settings;draft=structuredClone(config);toast('Personalização salva!');renderSettings();}
 }catch(err){notice(err.message);if(err.status===401&&op!=='login'&&location.pathname.startsWith('/admin'))await enterAdmin().catch(failure)}finally{if(b)b.disabled=false}
});
window.addEventListener('beforeunload',e=>{if(tab==='settings'&&draft&&config&&JSON.stringify(draft)!==JSON.stringify(config)){e.preventDefault();e.returnValue=''}});
(async()=>{try{if(location.pathname==='/admin'||location.pathname==='/admin/')await enterAdmin();else await loadPublic()}catch(e){failure(e)}})();
