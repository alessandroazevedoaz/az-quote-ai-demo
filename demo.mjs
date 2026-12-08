const models = {
  premium: ['Premium Collection', 'Capa editorial e destaques da viagem'],
  corporate: ['Corporate', 'Condições e itens em destaque'],
  express: ['Express', 'Apresentação compacta para cotações rápidas'],
  experience: ['Experience', 'Serviços agrupados por tipo']
}
const kinds = ['Aéreo', 'Hospedagem', 'Transfer', 'Experiência', 'Outro']
const makeLine = (kind = 'Hospedagem', name = '', cents = 0, quantity = 1, selected = true) =>
  ({id: crypto.randomUUID(), kind, name, cents, quantity, selected})
const sample = {
  id: 'doha-dubai', title: 'Doha e Dubai em família', client: 'Família Exemplo', destination: 'Doha · Dubai',
  template: 'premium', notes: 'Valores fictícios em reais. Exemplo de proposta para 2 adultos.',
  lines: [
    makeLine('Aéreo', 'Voo ida e volta · opção econômica', 485000, 2),
    makeLine('Hospedagem', 'Dubai Marina · 4 noites', 129000, 4),
    makeLine('Hospedagem', 'Palm Jumeirah · 4 noites', 164000, 4, false),
    makeLine('Transfer', 'Transfer privativo de chegada', 28500)
  ], messages: []
}
const cacheKey = 'az-quote-demo-v1'
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
const real = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})
const money = cents => real.format(cents / 100)
const total = q => q.lines.reduce((sum, line) => sum + (line.selected ? line.cents * line.quantity : 0), 0)
let drafts
try { drafts = JSON.parse(localStorage.getItem(cacheKey)) } catch { drafts = null }
if (!Array.isArray(drafts)) drafts = [sample]
function persist(){
  try { localStorage.setItem(cacheKey, JSON.stringify(drafts)); return true } catch { return false }
}
let current = null
let screen = 'home'
let tab = 'chat'
let attachments = []
let shared = ''
const app = document.querySelector('#app')

function proposal(q){
  const shown = q.template === 'experience' ? [...q.lines].sort((a,b)=>a.kind.localeCompare(b.kind)) : q.lines
  return `<article class="paper ${q.template}">
    <header><small>AZ TRAVEL UNIGLOBE · PROPOSTA DEMONSTRATIVA</small>
    <h2>${escape(q.title || 'Sua próxima viagem')}</h2><p>${escape([q.client,q.destination].filter(Boolean).join(' · '))}</p></header>
    <div class="paper-body">${shown.length ? shown.map(line=>`<section><small>${escape(line.kind)} · ${line.selected?'Incluído':'Alternativa'}</small>
    <strong>${escape(line.name || 'Serviço sem nome')}</strong><div class="amount">${money(line.cents * line.quantity)}</div>
    ${q.template==='express'?'':`<small>${line.quantity} × ${money(line.cents)}</small>`}</section>`).join(''):'<p>Adicione serviços para montar a proposta.</p>'}
    ${q.notes ? `<section class="notes">${escape(q.notes)}</section>` : ''}
    <footer>Total dos serviços incluídos <strong class="amount">${money(total(q))}</strong></footer></div>
  </article>`
}
function refreshPreview(){
  const preview = document.querySelector('#preview')
  if(preview) preview.innerHTML = proposal(current)
  const status = document.querySelector('#save-status')
  if(status) status.textContent = persist() ? 'Alterações salvas neste navegador' : 'Armazenamento local indisponível'
  shared = ''
  document.querySelector('#share')?.replaceChildren()
}
function modelCards(){
  return Object.entries(models).map(([key,value])=>`<button class="card" data-action="model" data-model="${key}"><small>Template</small><b>${value[0]}</b><small>${value[1]}</small></button>`).join('')
}
function quoteCards(){
  return drafts.map(q=>`<button class="card" data-action="open" data-id="${escape(q.id)}"><small>${escape(q.destination || 'Cotação em elaboração')}</small><b>${escape(q.title || 'Sem título')}</b><small>${q.lines.length} serviços · ${money(total(q))}</small></button>`).join('')
}
function openQuote(q, selectedTab = 'chat'){
  if(!q) return
  attachments.forEach(a=>URL.revokeObjectURL(a.url))
  current=q;screen='workspace';tab=selectedTab;attachments=[];shared='';render()
}
function createQuote(model='premium'){
  const q={id:crypto.randomUUID(),title:'Nova cotação',client:'',destination:'',template:model,notes:'',lines:[],messages:[]}
  drafts.unshift(q);persist();openQuote(q)
}
function chat(){
  return `<section class="panel" aria-label="Workspace conversacional">
    <div><h2>Workspace conversacional</h2><p class="hint">Simulação guiada. Os prints ficam nesta sessão e a simulação usa exemplos fixos.</p></div>
    <div class="drop" aria-label="Área para colar ou soltar prints">
      <label for="paste-image">Cole sua imagem aqui</label>
      <textarea id="paste-image" readonly rows="4" aria-describedby="paste-help" placeholder="Clique neste bloco e pressione Ctrl+V para colar um print"></textarea>
      <small id="paste-help">Copie uma imagem ou captura de tela e cole neste bloco. No Mac, use ⌘V.</small>
      <div class="inline"><button data-action="paste-image">Colar imagem</button><button data-action="pick">Selecionar imagem</button></div>
      <small>Também pode arrastar · PNG, JPG ou WebP · até 10 MB por arquivo</small>
      <input id="files" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>
    </div>
    <div class="attachments">${attachments.map(a=>`<div class="attachment"><img src="${escape(a.url)}" alt="Prévia do print"><small>${escape(a.name)}</small><button data-action="remove-print" data-id="${a.id}" aria-label="Remover print">Remover</button></div>`).join('')}</div>
    ${current.messages.map(m=>`<div class="message ${m.role==='user'?'user':''}"><small>${m.role==='user'?'Você':'Assistente DEMO'}</small><span>${escape(m.text)}</span></div>`).join('')}
    <label>Instruções<textarea id="prompt" maxlength="400" placeholder="Ex.: incluir hotel e transfer para duas pessoas"></textarea></label>
    <div class="inline"><button class="primary" data-action="simulate">Simular interpretação</button><button data-action="example">Inserir serviços de exemplo</button></div>
    <p class="status" id="upload-status" role="status"></p>
  </section>`
}
function editor(){
  return `<section class="panel"><h2>Editor visual</h2>
    <label>Título<input data-field="title" maxlength="90" value="${escape(current.title)}"></label>
    <div class="fields"><label>Cliente fictício<input data-field="client" maxlength="70" value="${escape(current.client)}"></label><label>Destino<input data-field="destination" maxlength="70" value="${escape(current.destination)}"></label></div>
    <label>Template<select data-field="template">${Object.entries(models).map(([k,v])=>`<option value="${k}" ${current.template===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>
    ${current.lines.map(l=>`<div class="line" data-line="${escape(l.id)}">
     <div class="inline"><label><input type="checkbox" data-item="selected" ${l.selected?'checked':''}> Incluir no total</label><button data-action="remove" data-id="${escape(l.id)}">Remover</button></div>
     <label>Serviço<input data-item="name" maxlength="120" value="${escape(l.name)}"></label>
     <div class="fields"><label>Tipo<select data-item="kind">${kinds.map(k=>`<option ${l.kind===k?'selected':''}>${k}</option>`).join('')}</select></label><label>Quantidade<input data-item="quantity" type="number" min="1" max="100" value="${l.quantity}"></label><label>Valor unitário (R$)<input data-item="cents" inputmode="decimal" value="${(l.cents/100).toFixed(2).replace('.',',')}"></label></div></div>`).join('')}
    <button data-action="add">Adicionar serviço</button>
    <label>Observações<textarea data-field="notes" maxlength="350">${escape(current.notes)}</textarea></label>
  </section>`
}
function compare(){
  const sorted=[...current.lines].sort((a,b)=>a.cents*a.quantity-b.cents*b.quantity)
  return `<section class="panel"><h2>Comparativo de serviços</h2><p class="hint">Ordenado pelo valor total de cada item.</p>
  ${!sorted.length?'<p>Adicione serviços para comparar.</p>':`<div class="table"><table><thead><tr><th>Serviço</th><th>Qtd.</th><th>Total</th><th>Proposta</th></tr></thead><tbody>
    ${sorted.map(l=>`<tr><td>${escape(l.name || 'Serviço sem nome')}<small>${escape(l.kind)}</small></td><td>${l.quantity}</td><td>${money(l.cents*l.quantity)}</td><td><button data-action="toggle" data-id="${escape(l.id)}" aria-pressed="${l.selected}">${l.selected?'Incluído':'Incluir'}</button></td></tr>`).join('')}</tbody></table></div>`}</section>`
}
function render(){
  document.querySelector('#where').textContent={home:'Visão geral',quotes:'Cotações',templates:'Templates',workspace:'Workspace de cotação'}[screen]
  document.querySelectorAll('nav [data-action]').forEach(b=>{if(b.dataset.action===screen)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})
  const root=document.querySelector('#content')
  if(screen==='home') root.innerHTML=`<section class="hero"><small>AMBIENTE DEMO</small><h1>Qual viagem vamos<br>preparar hoje?</h1><p>Crie uma cotação, compare opções e veja como o cliente recebe a proposta. Use apenas dados e prints fictícios.</p><div class="inline"><button class="new" data-action="new">Criar cotação</button><button data-action="open" data-id="${sample.id}">Abrir exemplo</button></div></section><h2>Cotações recentes</h2><div class="grid">${quoteCards()}</div>`
  if(screen==='quotes') root.innerHTML=`<div class="toolbar"><h1>Cotações</h1><button class="primary" data-action="new">Nova cotação</button></div><p class="hint">Seus exemplos são armazenados neste navegador.</p><div class="grid">${quoteCards()}</div>`
  if(screen==='templates') root.innerHTML=`<h1>Templates</h1><p class="hint">Escolha um modelo para iniciar uma cotação.</p><div class="grid">${modelCards()}</div>`
  if(screen==='workspace'){
    root.innerHTML=`<div class="toolbar"><div><small>PROJETO DEMONSTRATIVO</small><h1>${escape(current.title || 'Nova cotação')}</h1></div>
    <div class="inline"><button data-action="pdf">Gerar PDF</button><button class="primary" data-action="online">Ver proposta online</button></div></div>
    <div class="tabs" role="tablist" aria-label="Workspace">${[['chat','Conversa'],['edit','Editor'],['compare','Comparativos']].map(([id,name])=>`<button role="tab" aria-selected="${tab===id}" data-action="tab" data-id="${id}">${name}</button>`).join('')}</div>
    <p id="save-status" class="status" aria-live="polite">Rascunho local</p><div id="share"></div>
    <div class="pane">${tab==='chat'?chat():tab==='edit'?editor():compare()}<div id="preview">${proposal(current)}</div></div>`
    root.querySelector('#files')?.addEventListener('change', e=>addPrints(e.target.files))
    const drop=root.querySelector('.drop')
    drop?.addEventListener('dragover', e=>e.preventDefault())
    drop?.addEventListener('drop', e=>{e.preventDefault();addPrints(e.dataTransfer.files)})
  }
}
function addPrints(files){
  let rejected = false
  for(const file of Array.from(files)){
    if(attachments.length>=8 || !['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>10485760){rejected=true;continue}
    attachments.push({id:crypto.randomUUID(),name:file.name,url:URL.createObjectURL(file)})
  }
  const prompt=document.querySelector('#prompt')?.value
  render()
  document.querySelector('#prompt').value=prompt || ''
  document.querySelector('#upload-status').textContent=rejected?'Aceitamos até oito imagens PNG, JPG ou WebP de até 10 MB.':attachments.length+' print(s) nesta sessão.'
  document.querySelector('#paste-image')?.focus()
}
async function pasteImage(){
  const quoteId = current.id
  const status = document.querySelector('#upload-status')
  const fallback = 'Clique no bloco e pressione Ctrl+V (ou ⌘V no Mac) para colar a imagem copiada.'
  if (!navigator.clipboard?.read) {
    status.textContent = fallback
    document.querySelector('#paste-image').focus()
    return
  }
  try {
    const items = await navigator.clipboard.read()
    const files = []
    for (const item of items) {
      const type = item.types.find(type => ['image/png', 'image/jpeg', 'image/webp'].includes(type))
      if (type) files.push(new File([await item.getType(type)], 'Imagem colada.' + type.split('/')[1], {type}))
    }
    if (screen !== 'workspace' || tab !== 'chat' || current.id !== quoteId) return
    if (files.length) addPrints(files)
    else {
      document.querySelector('#upload-status').textContent = 'Copie uma imagem ou print primeiro. ' + fallback
      document.querySelector('#paste-image').focus()
    }
  } catch {
    if (screen !== 'workspace' || tab !== 'chat' || current.id !== quoteId) return
    document.querySelector('#upload-status').textContent = fallback
    document.querySelector('#paste-image').focus()
  }
}
function example(){
  if(current.lines.length>=30)return
  current.lines.push(makeLine('Hospedagem','Hotel Serra Azul · diária fictícia',79000,3),makeLine('Transfer','Transfer aeroporto–hotel · exemplo',24000))
  persist()
}
function simulate(){
  const prompt=document.querySelector('#prompt').value.trim()
  if(prompt) current.messages.push({role:'user',text:prompt})
  const hasRoom=current.lines.length<30
  if(hasRoom)example()
  current.messages.push({role:'assistant',text:hasRoom?'Simulação concluída. Adicionei duas tarifas fictícias fixas. Confira os valores no Editor.':'Limite de serviços da demonstração atingido.'})
  current.messages=current.messages.slice(-20);persist();render()
}
function snapshot(q){
  return {title:q.title,client:q.client,destination:q.destination,template:q.template,notes:q.notes,
    lines:q.lines.map(({kind,name,cents,quantity,selected})=>({kind,name,cents,quantity,selected}))}
}
function shareProposal(){
  const url = new URL(location.pathname,location.origin)
  url.hash = 'demo-proposta='+encodeURIComponent(JSON.stringify(snapshot(current)))
  shared=url.href
  document.querySelector('#share').innerHTML=`<div class="panel share"><strong>Proposta online de demonstração</strong><p class="hint">O link contém uma cópia dos campos visíveis da proposta. Use dados fictícios.</p><a href="${escape(shared)}" target="_blank" rel="noopener noreferrer">Abrir visão do cliente</a><button data-action="copy">Copiar link DEMO</button><input aria-label="Endereço da proposta" readonly value="${escape(shared)}"><p id="copy-status" role="status"></p></div>`
}
function publicQuote(){
  try{
    const raw=location.hash.slice('#demo-proposta='.length)
    if(raw.length>52000) return null
    const q=JSON.parse(decodeURIComponent(raw))
    if(!q||!Object.hasOwn(models,q.template)||!Array.isArray(q.lines)||q.lines.length>32)return null
    if(!['title','client','destination','notes'].every(k=>typeof q[k]==='string'&&q[k].length<=350))return null
    if(!q.lines.every(l=>l&&kinds.includes(l.kind)&&typeof l.name==='string'&&l.name.length<=120&&Number.isSafeInteger(l.cents)&&l.cents>=0&&l.cents<=100000000&&Number.isSafeInteger(l.quantity)&&l.quantity>=1&&l.quantity<=100&&typeof l.selected==='boolean'))return null
    return q
  }catch{return null}
}
function start(){
  if(location.hash.startsWith('#demo-proposta=')){
    const q=publicQuote()
    app.innerHTML=`<main class="client"><div class="toolbar"><a href="./">AZ Quote AI · DEMO</a>${q?'<button data-action="pdf">Gerar PDF</button>':''}</div><p class="hint">Proposta demonstrativa · valores fictícios</p>${q?proposal(q):'<p>Este link de demonstração é inválido.</p>'}</main>`
    return
  }
  app.replaceChildren(document.querySelector('#shell').content.cloneNode(true));render()
}
app.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-action]')
  if(!button)return
  const {action,id,model}=button.dataset
  switch(action){
    case 'home':case 'quotes':case 'templates':screen=action;render();break
    case 'new':createQuote();break
    case 'model':createQuote(model);break
    case 'open':openQuote(drafts.find(q=>q.id===id));break
    case 'tab':tab=id;render();break
    case 'pick':document.querySelector('#files').click();break
    case 'paste-image':await pasteImage();break
    case 'remove-print':URL.revokeObjectURL(attachments.find(a=>a.id===id).url);attachments=attachments.filter(a=>a.id!==id);render();break
    case 'simulate':simulate();break
    case 'example':example();tab='edit';render();break
    case 'add':if(current.lines.length<30)current.lines.push(makeLine());persist();render();break
    case 'remove':current.lines=current.lines.filter(l=>l.id!==id);persist();render();break
    case 'toggle':{const line=current.lines.find(l=>l.id===id);line.selected=!line.selected;persist();render();break}
    case 'pdf':window.print();break
    case 'online':shareProposal();break
    case 'copy':try{await navigator.clipboard.writeText(shared);document.querySelector('#copy-status').textContent='Link copiado.'}catch{document.querySelector('#share input').select();document.querySelector('#copy-status').textContent='Copie o endereço selecionado.'}break
  }
})
app.addEventListener('input',e=>{
  if(screen!=='workspace'||!current)return
  const el=e.target
  if(el.dataset.field){current[el.dataset.field]=el.value;refreshPreview();return}
  if(!el.dataset.item)return
  const line=current.lines.find(l=>l.id===el.closest('[data-line]').dataset.line)
  switch(el.dataset.item){
    case 'selected':line.selected=el.checked;break
    case 'quantity':line.quantity=Math.max(1,Math.min(100,Math.trunc(el.valueAsNumber||1)));break
    case 'cents':{
      const value=el.value.trim().match(/^(\d{1,7})(?:[.,](\d{0,2}))?$/)
      if(!value){el.setCustomValidity('Informe um valor em reais, como 790,00.');return}
      el.setCustomValidity('');line.cents=Math.min(100000000,Number(value[1])*100+Number((value[2]||'').padEnd(2,'0')));break
    }
    default:line[el.dataset.item]=el.value
  }
  refreshPreview()
})
document.addEventListener('paste',e=>{
  if(!location.hash&&screen==='workspace'&&tab==='chat'&&e.clipboardData.files.length){e.preventDefault();addPrints(e.clipboardData.files)}
  else if(e.target.id==='paste-image'){
    e.preventDefault()
    document.querySelector('#upload-status').textContent='A área de transferência não contém uma imagem. Copie uma imagem ou captura de tela e tente novamente.'
  }
})
window.addEventListener('hashchange',start)
start()
