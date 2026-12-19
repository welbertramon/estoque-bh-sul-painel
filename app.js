let base,mode='all';const $=id=>document.getElementById(id);const qty=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});const isEnd=p=>p.available>0&&p.available<30;const matchesMode=(p,view)=>p.available>0&&(view==='ends'?isEnd(p):!isEnd(p));const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function openList(next){if(!base)return;mode=next;$('home').hidden=true;$('list').hidden=false;$('list-title').textContent=mode==='all'?'Todos os estoques':'Pontas de estoque';$('list-description').textContent=mode==='all'?'Selecione a subseção para consultar os produtos com saldo disponível, excluindo as pontas de estoque.':'Produtos com saldo disponível maior que zero e menor que 30.';$('section').value='';updateProductFilters(true);render();window.scrollTo(0,0);$('section').focus({preventScroll:true})}
function renderProduct(product) {
  let color = '';
  let discount = '';
  let discountedPrice = '';
  if (mode === 'ends') {
    color = product.available < 6 ? 'red' : product.available < 15 ? 'orange' : 'yellow';
    const percent = {red: 70, orange: 50, yellow: 30}[color];
    discount = '<span class="discount-label">' + percent + '% de desconto</span>';
    const originalCents = Math.round(product.price * 100);
    const discountedCents = Math.round(originalCents * (100 - percent) / 100);
    const unit = product.m2 ? 'por m²' : 'unitário';
    discountedPrice = '<div class="discount-label"><small>Com desconto ' + unit +
      '</small><strong>' + money.format(discountedCents / 100) + '</strong></div>';
  }

  return '<article class="product">' +
    '<div class="product-info' + (color ? ' discount-' + color : '') + '">' +
      '<div class="sku"><button type="button" class="copy-lm" data-lm="' + esc(product.lm) +
        '" aria-label="Copiar código LM ' + esc(product.lm) + '">LM ' + esc(product.lm) +
        ' <span aria-hidden="true">⧉</span></button><span class="copy-status" role="status"></span></div>' +
      '<div class="name">' + esc(product.name) + '</div>' + discount +
    '</div>' +
    '<div class="metric"><small>Estoque disponível</small><strong>' +
      qty.format(product.available) + (product.m2 ? ' m²' : '') + '</strong></div>' +
    '<div class="metric price"><small>Preço de venda ' + (product.m2 ? 'por m²' : 'unitário') +
      '</small><div><strong>' + money.format(product.price) + '</strong></div>' + discountedPrice + '</div></article>';
}
function render(){const section=$('section').value;if(!section){$('results').innerHTML='<div class="empty">Selecione uma subseção para ver os produtos.</div>';return}if (!$('subtype').value) {
  $('results').innerHTML = '<div class="empty">' + ($('subtype').disabled ? 'Atualize a base para carregar os subtipos desta subseção.' : 'Selecione um subtipo para ver os produtos.') + '</div>';
  return;
}const products=base.products.filter(p=>p.section===section&&matchesMode(p,mode)&&(!$('subtype').value||subtypeName(p.subtype)===$('subtype').value)).sort((a,b)=>b.available-a.available||a.name.localeCompare(b.name,'pt-BR'));$('results').innerHTML='<div class="result-count">'+products.length+' produto'+(products.length!==1?'s':'')+' nesta subseção</div>'+(products.length?products.map(renderProduct).join(''):'<div class="empty">'+(mode==='ends'?'Nenhuma ponta de estoque':'Nenhum produto com saldo disponível')+' nesta subseção.</div>')}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>openList(b.dataset.mode)));$('back').addEventListener('click',()=>{$('list').hidden=true;$('home').hidden=false;window.scrollTo(0,0);document.querySelector('[data-mode="'+mode+'"]').focus()});$('section').addEventListener('change',()=>{updateProductFilters(true);render()});

$('subtype').addEventListener('change',render);
$('results').addEventListener('click', async event => {
  const button = event.target.closest('.copy-lm');
  if (!button) return;

  const status = button.nextElementSibling;
  status.textContent = '';
  try {
    await navigator.clipboard.writeText(button.dataset.lm);
    status.textContent = 'Copiado!';
  } catch {
    status.textContent = 'Não foi possível copiar.';
  }
});
function baseTime(d){const m=String(d&&d.date||'').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);const t=m?Date.UTC(+m[3],+m[2]-1,+m[1]):0;const u=Date.parse(d&&d.updatedAt||'')||0;return Math.max(t,u)}
function loadRepoBase(){return fetch('dados/estoque.json?ts='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)}
window.addEventListener('stock-signin',()=>{Promise.all([StockAuth.fetch('/api/stock').then(r=>r.ok?r.json():null).catch(()=>null),loadRepoBase()]).then(([api,repo])=>{const data=repo&&(!api||baseTime(repo)>=baseTime(api))?repo:api;if(!data)throw Error();applyBase(data)}).catch(()=>{$('error').hidden=false;document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=true)});});
window.addEventListener('stock-signout',()=>{base=null;pending=null;updateProductFilters(true);$('results').innerHTML='';$('section').innerHTML='<option value="">Selecione uma subseção</option>';$('upload-preview').innerHTML='';$('upload-status').textContent='';$('save').disabled=true;$('file').value='';$('all-count').textContent='—';$('ends-count').textContent='—';});

function applyBase(data){
 base={...data,products:data.products.filter(p=>!StockImport.isExcludedSection(p.section)).map(p=>p.m2||!StockImport.isSquareMeter(p.name)?p:{...p,m2:true})};
 const positive=base.products.filter(p=>p.available>0);$('date').textContent=data.date;$('all-count').textContent=positive.filter(p=>matchesMode(p,'all')).length;$('ends-count').textContent=positive.filter(isEnd).length;const selected=$('section').value;$('section').innerHTML='<option value="">Selecione uma subseção</option>';[...new Set(positive.map(p=>p.section))].sort().forEach(s=>{const option=document.createElement('option');option.value=s;option.textContent=s;$('section').append(option)});if(positive.some(p=>p.section===selected))$('section').value=selected;updateProductFilters();render();document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=false);$('error').hidden=true;}
function nav(upload){$('upload').hidden=!upload;$('home').hidden=upload;$('list').hidden=true;$('nav-stock').classList.toggle('active',!upload);$('nav-upload').classList.toggle('active',upload);window.scrollTo(0,0)}
$('nav-upload').onclick=()=>nav(true);$('nav-stock').onclick=()=>nav(false);
let pending=null;
$('file').addEventListener('change',async()=>{pending=null;$('save').disabled=true;$('upload-preview').innerHTML='';$('upload-status').textContent='';const file=$('file').files[0];if(!file)return;try{if(!/\.xlsx$/i.test(file.name))throw Error('Selecione um arquivo .xlsx.');if(file.size>10*1024*1024)throw Error('O arquivo deve ter até 10 MB.');const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:null});pending=StockImport.parse(rows,file.name);const count=pending.products.filter(p=>p.available>0).length;$('upload-preview').innerHTML='<div class="filter"><strong>'+esc(file.name)+'</strong><p>Data da base: '+esc(pending.date)+'<br>'+count+' produtos com saldo positivo<br>'+pending.excluded+' produtos zerados ou negativos desconsiderados<br>'+pending.products.filter(isEnd).length+' pontas de estoque</p><p>A atualização substitui a base atual.</p></div>';$('save').disabled=false;}catch(e){$('upload-status').textContent=e.message;}});
$('save').addEventListener('click',async()=>{if(!pending)return;$('save').disabled=true;$('file').disabled=true;$('upload-status').textContent='Salvando a nova base…';try{const r=await StockAuth.fetch('/api/stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending)});const data=await r.json();if(!r.ok)throw Error(data.error||'Não foi possível salvar.');applyBase(data);pending=null;$('file').value='';$('upload-preview').innerHTML='';$('upload-status').textContent='Base atualizada com sucesso! Os dados já estão disponíveis nas consultas.';}catch(e){$('upload-status').textContent=e.message+' A base anterior foi mantida.';$('save').disabled=false;}finally{$('file').disabled=false;}});
window.addEventListener('focus',()=>{if(!base)return;Promise.all([StockAuth.fetch('/api/stock',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null),loadRepoBase()]).then(([api,repo])=>{const d=repo&&(!api||baseTime(repo)>=baseTime(api))?repo:api;if(d&&baseTime(d)>baseTime(base))applyBase(d)}).catch(()=>{});});

function subtypeName(value) {
  return String(value || '').trim().split(/\s+/)[0] || '';
}
function fillProductFilter(id, values, reset) {
  const select = $(id);
  const previous = reset ? '' : select.value;
  select.innerHTML = '';
  const all = document.createElement('option');
  all.value = '';
  all.textContent = id === 'type' ? 'Todos os tipos' : 'Selecione um subtipo';
  select.append(all);
  [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).forEach(value=>{
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.append(option);
  });
  select.value = values.includes(previous) ? previous : '';
  const hasValues = values.some(Boolean);
  const hasSection = Boolean($('section').value);
  $(id + '-filter').hidden = id === 'subtype' ? !hasSection : !hasValues;
  select.disabled = !hasValues;
  if (id === 'subtype' && hasSection && !hasValues) {
    all.textContent = 'Subtipos ausentes na base';
  }
  if (id === 'subtype') {
    $('subtype-help').hidden = !hasSection || hasValues;
  }
}
function updateProductFilters(resetSubtype = false) {
  const products = (base?.products || []).filter(p=>p.section === $('section').value && matchesMode(p,mode));
  fillProductFilter('subtype', products.map(p=>subtypeName(p.subtype)), resetSubtype);
}
