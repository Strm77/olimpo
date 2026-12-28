/* ===== Adaptador Olimpo: dados no Supabase do Olimpo + agente pela função /api/leitor-edital/claude =====
   Injetado no fim do script da página (no lugar do adaptador-api.js), antes de boot().
   Reatribui só a camada de dados e do agente; toda a interface (abas, CRUD, filtros, gaveta do chat,
   prazos e score) continua igual ao protótipo. A página roda num iframe do Olimpo (mesma origem) e usa
   a ponte window.parent.olimpoLeitor: { supabase, cloud, pdfjs() }. */
const OL=(()=>{try{return window.parent!==window?window.parent.olimpoLeitor||null:null}catch(e){return null}})();
const SB=OL&&OL.cloud?OL.supabase:null;
const BUCKET='leitor-edital';
const API_CLAUDE='/api/leitor-edital/claude';
db=null;assets=null;sample=null;

const sbErr=e=>{const m=String(e&&e.message||e||'');return /relation .* does not exist|could not find the table|schema cache/i.test(m)?'As tabelas do Leitor de Edital ainda não foram criadas no Supabase (falta aplicar supabase/leitor_edital.sql).':/failed to fetch|network/i.test(m)?'Sem conexão com o servidor.':m||'erro'};
const ok=r=>{if(r.error)throw new Error(sbErr(r.error));return r.data};

/* análise <-> linha da tabela leitor_edital */
const toRow=e=>({id:e.id,nome:String(e.nome||'').slice(0,200),nota:e.nota||'',status:e.status||'pronto',erro:e.err||null,n_paginas:e.nPages||0,parcial:!!e.partial,
  arquivos:e.files||[],analise:e.analysis||{},marcacoes:e.marks||{},checklist:e.check||{},decisao:e.decisao||null,log:e.log||[],
  criado_em:new Date(e.createdAt||Date.now()).toISOString(),atualizado_em:new Date().toISOString()});
const fromRow=r=>({id:r.id,type:'edital',nome:r.nome,nota:r.nota||'',status:r.status,err:r.erro||undefined,nPages:r.n_paginas,partial:r.parcial,
  files:r.arquivos||[],analysis:r.analise||{},marks:r.marcacoes||{},check:r.checklist||{},decisao:r.decisao,log:r.log||[],
  createdAt:Date.parse(r.criado_em),_upd:Date.parse(r.atualizado_em)});

/* ---------- armazenamento ---------- */
store.list=async()=>ok(await SB.from('leitor_edital').select('*').order('criado_em',{ascending:false})).map(fromRow);
store.flush=async function(id){if(this.busy[id]){this.t[id]=setTimeout(()=>this.flush(id),300);return}const e=this.pend[id];if(!e)return;delete this.pend[id];this.busy[id]=1;
  try{if(SB)ok(await SB.from('leitor_edital').upsert(toRow(e)))}catch(err){toast('Não foi possível salvar: '+err.message)}finally{this.busy[id]=0}};
store.del=async e=>{const paths=(e.files||[]).map(f=>f.pdfId).filter(Boolean);if(paths.length){try{await SB.storage.from(BUCKET).remove(paths)}catch(err){}}
  ok(await SB.from('leitor_edital').delete().eq('id',e.id));delete PG[e.id]};
store.msgs=async id=>{if(id==='exemplo')return MEM.exemplo||(MEM.exemplo=[]);if(!SB)return[];
  return ok(await SB.from('leitor_edital_mensagem').select('role,texto,criado_em').eq('edital_id',id).order('criado_em')).map(m=>({role:m.role,text:m.texto,at:Date.parse(m.criado_em)}))};
store.addMsg=async(id,m)=>{if(id==='exemplo'||!SB)return;try{ok(await SB.from('leitor_edital_mensagem').insert({edital_id:id,role:m.role,texto:m.text,criado_em:new Date(m.at).toISOString()}))}catch(e){toast('Mensagem não salva no histórico')}};
/* texto por página: cria a análise primeiro (as páginas apontam para ela) e grava em lotes */
store.putPages=async(e,pages)=>{
  // reanálise ("refazer") chama putPages de novo para o mesmo edital: não é um edital novo e as páginas já existem
  const ja=ok(await SB.from('leitor_edital').select('id').eq('id',e.id)).length>0;
  ok(await SB.from('leitor_edital').upsert(toRow(e)));
  if(!ja){try{OL&&OL.criado&&OL.criado(e.id,e.nome)}catch(_){}}
  ok(await SB.from('leitor_edital_pagina').delete().eq('edital_id',e.id));
  for(let i=0;i<pages.length;i+=200)ok(await SB.from('leitor_edital_pagina').insert(pages.slice(i,i+200).map(p=>({edital_id:e.id,n:p.n,arquivo:p.file,texto:p.text}))))};
store.pages=async e=>{if(PG[e.id])return PG[e.id];if(!SB||e.example)return null;const out=[];
  try{for(let de=0;;de+=1000){const q=ok(await SB.from('leitor_edital_pagina').select('n,arquivo,texto').eq('edital_id',e.id).order('n').range(de,de+999));out.push(...q.map(p=>({n:p.n,file:p.arquivo,text:p.texto})));if(q.length<1000)break}}catch(err){return null}
  if(out.length)PG[e.id]=out;return PG[e.id]||null};

/* PDFs originais no bucket privado (pasta = id do usuário) */
let UID=null;
const PDFS={async upload(f){const path=UID+'/'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36))+'.pdf';ok(await SB.storage.from(BUCKET).upload(path,f,{contentType:'application/pdf',upsert:false}));return{id:path}},
  async delete(path){await SB.storage.from(BUCKET).remove([path])}};
const _vReg=vReg;vReg=E=>_vReg(E).replace(/href="\/_blob\/([^"]+)"/g,(m,p)=>`href="#pdf" data-pdf="${p}"`);
document.addEventListener('click',async ev=>{const a=ev.target.closest('a[data-pdf]');if(!a)return;ev.preventDefault();const w=window.open('','_blank');
  try{const r=ok(await SB.storage.from(BUCKET).createSignedUrl(a.dataset.pdf.replace(/&amp;/g,'&'),300));if(w)w.location=r.signedUrl;else location.href=r.signedUrl}catch(err){if(w)w.close();toast('Não foi possível abrir o PDF: '+err.message)}});

/* PDF -> texto: usa o pdf.js do próprio Olimpo (sem CDN) */
readPdfs=async(files,onP)=>{const lib=await OL.pdfjs();const out=[];
  for(const f of files){const doc=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
    for(let i=1;i<=doc.numPages;i++){const pg=await doc.getPage(i);const tc=await pg.getTextContent();let s='',y=null;for(const it of tc.items){if(!('str' in it))continue;const yy=it.transform?it.transform[5]:y;if(y!==null&&Math.abs(yy-y)>2)s+='\n';else if(s&&!s.endsWith(' '))s+=' ';s+=it.str;y=yy}
      out.push({n:out.length+1,file:f.name,text:s.replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim()});onP(f.name,i,doc.numPages)}}
  return out};

/* ---------- agente: uma volta por chamada; as ferramentas rodam aqui, sobre o texto do edital ---------- */
const erroC=(msg,code)=>Object.assign(new Error(msg),{code});
async function volta(payload,onDelta){
  const {data}=await SB.auth.getSession();const tk=data&&data.session&&data.session.access_token;if(!tk)throw erroC('Sua sessão expirou. Saia e entre de novo no Olimpo.','session_expired');
  const r=await fetch(API_CLAUDE,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk},body:JSON.stringify(payload)});
  if(!r.ok){let m='Erro '+r.status,c;try{const j=await r.json();m=j.erro||m;c=j.code}catch(e){if(r.status===404)m='A função do agente não foi publicada no Vercel.'}throw erroC(m,c||(r.status===429?'rate_limited':'upstream_error'))}
  const rd=r.body.getReader(),dec=new TextDecoder();let buf='',txt='',fim=null;
  for(;;){const {value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;
    while((i=buf.indexOf('\n\n'))>-1){const b=buf.slice(0,i);buf=buf.slice(i+2);const ev=(/^event: (.*)$/m.exec(b)||[])[1],dt=(/^data: (.*)$/m.exec(b)||[])[1];if(!dt)continue;const d=JSON.parse(dt);
      if(ev==='texto'){txt+=d.t;onDelta&&onDelta(txt)}else if(ev==='fim')fim=d;else if(ev==='erro')throw erroC(d.erro,d.code)}}
  if(!fim)throw erroC('A conexão com o Claude caiu antes do fim. Tente de novo.','upstream_error');return fim}
const runTool=(tl,u)=>{const t=tl.find(x=>x.name===u.name);try{if(!t)throw new Error('ferramenta desconhecida: '+u.name);const inp=u.input&&typeof u.input==='object'?u.input:{};
  if(u.name==='buscar'&&typeof inp.termo!=='string')throw new Error('INVALID_JSON: informe "termo" como texto');if(u.name==='ler_paginas'&&!Number.isFinite(+inp.de))throw new Error('INVALID_JSON: informe "de" como número');
  return{type:'tool_result',tool_use_id:u.id,content:String(t.execute(inp))}}catch(e){return{type:'tool_result',tool_use_id:u.id,content:String(e.message||e),is_error:true}}};
const claudeSample=async(input,opts={})=>{const tl=opts.tools||[];const msgs=typeof input==='string'?[{role:'user',content:input}]:input.map(m=>({role:m.role,content:m.content}));
  for(let n=0;n<20;n++){const r=await volta({modo:opts.onText?'chat':'analise',messages:msgs},opts.onText?t=>opts.onText({text:t}):null);
    if(r.stop_reason==='refusal')throw erroC('O Claude recusou este pedido.','refused');
    const text=r.content.filter(b=>b.type==='text').map(b=>b.text).join('');const uses=r.content.filter(b=>b.type==='tool_use');
    if(r.stop_reason==='max_tokens'&&uses.length)throw erroC('A resposta passou do limite de tamanho. Tente de novo.','upstream_error');
    if(r.stop_reason!=='tool_use'||!uses.length)return{text,truncated:r.stop_reason==='max_tokens'};
    msgs.push({role:'assistant',content:r.content});msgs.push({role:'user',content:uses.map(u=>runTool(tl,u))})}
  throw erroC('O agente consultou o documento vezes demais sem concluir. Tente de novo.','upstream_error')};

/* análise: igual à do protótipo, mas guarda o motivo da falha (antes a tela mostrava só "erro")
   e não insiste quando o problema é de configuração ou de permissão */
runAnalysis=async(E,step)=>{
  const pages=await store.pages(E);if(!pages)throw new Error('Texto do edital indisponível');
  const c=ctx(pages);E.partial=c.partial;E.analysis=E.analysis||{};const tl=tools(pages);const falhas=[];
  const fatal=code=>code==='not_configured'||code==='not_granted'||code==='session_expired';
  const job=async(k,P,label)=>{step(k,'run',label);for(let a=0;a<2;a++){try{const r=await sample(P+PERF()+'\n\nDOCUMENTO:\n'+c.text,{tools:tl,modelTier:'default'});E.analysis[k]=parseJ(r.text);step(k,'ok',label);return}
    catch(err){const m=err?.message||'falhou';if(fatal(err?.code)||a===1){falhas.push({k,m,code:err?.code});step(k,'err',label+' — '+m);return}if(err?.code==='rate_limited')await new Promise(r=>setTimeout(r,5000))}}};
  await Promise.all([job('a',PA,'Ficha bate-pronto, score, riscos e prazos'),job('b',PB,'Habilitação nas 4 frentes e checklist'),job('c',PC,'Objeto, proposta, contrato, garantias e impugnação')]);
  E.status=E.analysis.a?'pronto':'erro';
  if(E.status==='erro'){const f=falhas.find(x=>x.k==='a')||falhas[0];E.err=f?f.m:'O agente não respondeu.'}else{delete E.err;if(falhas.length)E.log=(E.log||[]).concat({at:Date.now(),ev:'Partes sem resposta: '+falhas.map(x=>x.m).join(' · ').slice(0,200)}).slice(-60)}
  E.log=(E.log||[]).concat({at:Date.now(),ev:E.status==='pronto'?'Análise gerada pelo agente':'Análise falhou: '+(E.err||'')}).slice(-60)};

/* o agente está ativo no servidor? (sem a chave, avisa antes de ler os PDFs) */
let AGENTE={ok:true,msg:''};
const checaAgente=async()=>{try{const r=await fetch(API_CLAUDE,{method:'GET'});if(r.ok){const j=await r.json();AGENTE={ok:!!j.ativo,msg:j.ativo?'':(j.erro||'O agente não está ativo no servidor.')}}}catch(e){}
  if(!AGENTE.ok){sample=null;$('#sync').textContent='Análise pelo Claude: use “Trazer do Claude”'}};
const _redo=redo;redo=async()=>{if(!AGENTE.ok){toast('Refaça no Analista de editais do Claude e traga com “Trazer do Claude”');return}return _redo()};
const _openNew=openNew;openNew=function(){_openNew();if(!AGENTE.ok){const n=$('#newNote');n.hidden=false;n.textContent='A análise automática daqui está desligada (sem chave de API). Analise no seu Claude e use “Trazer do Claude”: ';const a=document.createElement('a');a.href=ANALISTA_URL;a.target='_blank';a.rel='noopener';a.textContent='abrir o Analista de editais';a.style.cssText='color:var(--lime);text-decoration:underline';n.append(a)}};$('#newBtn').onclick=openNew;

/* ---------- trazer do Claude: análise feita no artifact "Analista de editais" (roda no seu plano do Claude, sem API) ---------- */
const ANALISTA_URL='https://claude.ai/artifact/3DD4wJP3UE1NTsK15iFeLC';
const impDlg=document.createElement('dialog');impDlg.id='dImp';
impDlg.innerHTML=`<form class="dlg" method="dialog"><h2>Trazer análise do Claude</h2>
  <p>1. Abra o <a href="${ANALISTA_URL}" target="_blank" rel="noopener" style="color:var(--lime);text-decoration:underline">Analista de editais</a> no claude.ai e envie o edital com os anexos. A análise usa o seu plano do Claude, sem chave de API.</p>
  <p>2. Com a análise pronta, clique em <b>Copiar para o Olimpo</b>.</p>
  <p>3. Cole aqui, ou envie o arquivo <b>.json</b> / <b>.txt</b> baixado no Analista, e importe. Ela entra no histórico do Olimpo com as páginas, o score, os riscos e a decisão, pronta para vincular a um projeto.</p>
  <textarea class="fx" id="impTxt" rows="6" placeholder="Cole aqui o que o Analista copiou" style="font:13px ui-monospace,monospace"></textarea>
  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:8px 0 2px">
    <label class="pbtn" for="impFile" style="cursor:pointer">Enviar arquivo (.json ou .txt)</label>
    <input type="file" id="impFile" accept=".json,.txt,application/json,text/plain" style="position:absolute;width:1px;height:1px;opacity:0">
    <span class="note" id="impFileNome" style="padding:0" hidden></span>
  </div>
  <p class="note" id="impErr" style="padding:0;color:var(--bad)" hidden></p>
  <div class="row-end"><button class="pbtn" value="cancel">Fechar</button><button class="pbtn lime" id="impGo" type="button">Importar</button></div></form>`;
document.body.append(impDlg);
const nb=$('#newBtn');const ib=document.createElement('button');ib.className='pbtn';ib.id='impBtn';ib.type='button';ib.textContent='Trazer do Claude';nb.parentNode.insertBefore(ib,nb);
ib.onclick=()=>{if(!SB){toast('Disponível só para contas na nuvem do Olimpo');return}$('#impTxt').value='';$('#impErr').hidden=true;$('#impFile').value='';$('#impFileNome').hidden=true;impDlg.showModal()};
/* arquivo baixado no Analista (.json ou .txt): lido como texto e importado pelo MESMO caminho da colagem */
const IMP_EXT=/\.(json|txt)$/i,IMP_MAX=60*1024*1024;
async function lerArquivoAnalise(f){if(!f)throw new Error('Nenhum arquivo escolhido.');
  if(!IMP_EXT.test(f.name||''))throw new Error('Formato não suportado ('+(f.name||'arquivo')+'). Envie o arquivo .json ou .txt baixado no Analista de editais.');
  if(!f.size)throw new Error('O arquivo '+f.name+' está vazio.');
  if(f.size>IMP_MAX)throw new Error('O arquivo '+f.name+' é grande demais para ser uma análise.');
  const t=await f.text();if(!t.trim())throw new Error('O arquivo '+f.name+' está vazio.');return t}
$('#impFile').onchange=async ev=>{const f=ev.target.files&&ev.target.files[0],er=$('#impErr'),nm=$('#impFileNome'),b=$('#impGo');er.hidden=true;nm.hidden=true;if(!f)return;b.disabled=true;
  try{const t=await lerArquivoAnalise(f);await importarAnalise(t,true);$('#impTxt').value=t;nm.textContent='Arquivo pronto: '+f.name+'. Clique em Importar.';nm.hidden=false}
  catch(err){$('#impTxt').value='';er.textContent=err.message||'Não foi possível ler o arquivo';er.hidden=false}finally{b.disabled=false;ev.target.value=''}};
async function importarAnalise(txt,soValidar){let j;try{j=JSON.parse(String(txt||'').replace(/^\uFEFF/,'').trim())}catch(e){throw new Error('O conteúdo não é uma análise do Analista de editais. Use o botão "Copiar para o Olimpo" (ou baixe o arquivo) de lá.')}
  if(!j||j.olimpo!=='leitor-edital'||!j.edital||!j.edital.id||!Array.isArray(j.paginas))throw new Error('O conteúdo não é uma análise do Analista de editais.');
  const e=j.edital;if(!e.analysis||!e.analysis.a)throw new Error('Essa análise ainda não terminou no Claude: espere ficar pronta e copie de novo.');
  if(soValidar)return null;
  const P=j.paginas.map((p,i)=>({n:+p.n||i+1,file:String(p.file||''),text:String(p.text||'').replace(/\u0000/g,'')}));
  const ja=listing.find(x=>x.id===e.id);
  const E={id:String(e.id).slice(0,64),type:'edital',nome:String(e.nome||'Edital').slice(0,200),nota:e.nota||'',status:'pronto',nPages:P.length,partial:!!e.partial,
    files:(e.files||[]).map(f=>({name:f.name,pages:f.pages})),analysis:e.analysis,marks:e.marks||{},check:e.check||{},decisao:e.decisao||null,
    log:(e.log||[]).concat({at:Date.now(),ev:ja?'Atualizada com a análise do Claude':'Trazida do Analista de editais (Claude)'}).slice(-60),createdAt:e.createdAt||Date.now()};
  await store.putPages(E,P);PG[E.id]=P;listing=listing.filter(x=>x.id!==E.id);listing.unshift(E);return E}
$('#impGo').onclick=async()=>{const b=$('#impGo'),er=$('#impErr');b.disabled=true;er.hidden=true;
  try{const E=await importarAnalise($('#impTxt').value);impDlg.close();tab='bate';open(E.id,true);renderAll();toast('Análise trazida do Claude: '+E.nome)}
  catch(err){er.textContent=err.message||'Não foi possível importar';er.hidden=false}finally{b.disabled=false}};

/* perfil da empresa: salvo junto com a nova análise */
const salvaPerfil=async t=>{if(!SB)return;try{ok(await SB.from('leitor_edital_perfil').upsert({owner_id:UID,texto:t,atualizado_em:new Date().toISOString()}))}catch(e){}};
$('#goNew').addEventListener('click',()=>{if(files.length&&sample)salvaPerfil($('#perfil').value.trim())});

/* acompanha análises que outra aba está fazendo (status "analisando" recente) */
const vigiando=new Set();
async function vigiar(id){if(vigiando.has(id))return;vigiando.add(id);try{for(let n=0;n<240;n++){await new Promise(r=>setTimeout(r,5000));
  const q=await SB.from('leitor_edital').select('*').eq('id',id).maybeSingle();if(q.error)continue;if(!q.data)break;const s=fromRow(q.data);const i=listing.findIndex(x=>x.id===id);if(i<0)break;
  if(s.status!=='analisando'){Object.assign(listing[i],s);delete PG[id];renderAll();if(s.status==='pronto')toast('Análise pronta: '+s.nome);break}}}finally{vigiando.delete(id)}}

/* ---------- vínculo com cliente/projeto da Stefanini (Olimpo) ---------- */
const _renderAllOl=renderAll;renderAll=function(){_renderAllOl.apply(this,arguments);try{olVinculo()}catch(_){}};
function olVinculo(){const A=document.getElementById('analysis');if(!A)return;let bar=document.getElementById('olVinc');
  const pode=OL&&OL.vinculo&&cur&&!cur.example&&cur.id!=='exemplo';if(!pode){if(bar)bar.remove();return}
  if(!bar){bar=document.createElement('div');bar.id='olVinc';A.parentNode.insertBefore(bar,A)}
  const V=OL.vinculo(cur.id);
  bar.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 14px;padding:10px 12px 10px 16px;border-radius:18px;font:500 13px Manrope,system-ui,sans-serif;'+(V?'background:'+V.cor+';color:'+V.ink:'background:#1b1f24;color:#cfd6df;border:1px dashed #3a414a');
  const btn='border:0;border-radius:999px;padding:7px 14px;font:600 12px Manrope,system-ui,sans-serif;cursor:pointer;';
  if(V){bar.innerHTML=`<span style="flex:1;min-width:200px">Vinculado a <b>${esc(V.cliente)}</b> › <b>${esc(V.projeto)}</b></span><button id="olAbrir" style="${btn}background:#fff;color:#0d0d0d">Abrir projeto →</button><button id="olTirar" style="${btn}background:rgba(255,255,255,.18);color:inherit">Desvincular</button>`;
    bar.querySelector('#olAbrir').onclick=()=>OL.abrirProjeto(V.projectId);bar.querySelector('#olTirar').onclick=()=>{OL.desvincular(cur.id);olVinculo()};return}
  const P=OL.projetos?OL.projetos():[],C=OL.clientes?OL.clientes():[];
  bar.innerHTML=`<span style="flex:1;min-width:200px">Este edital ainda não está ligado a um cliente/projeto da Stefanini.</span><select id="olSel" style="max-width:260px;border-radius:999px;padding:7px 10px;background:#0f1216;color:#e8edf2;border:1px solid #3a414a;font:500 12px Manrope,system-ui,sans-serif"><option value="">Vincular a…</option>${P.length?`<optgroup label="Projeto existente">${P.map(p=>`<option value="p:${p.id}">${esc(p.label)}</option>`).join('')}</optgroup>`:''}${C.length?`<optgroup label="Novo projeto no cliente">${C.map(c=>`<option value="c:${c.id}">+ ${esc(c.nome)}</option>`).join('')}</optgroup>`:''}</select>`;
  bar.querySelector('#olSel').onchange=ev=>{const v=ev.target.value;if(!v)return;const [k,id]=v.split(':');if(k==='p')OL.vincular(cur.id,+id);else OL.novoProjeto(cur.id,+id,cur.nome);toast('Edital vinculado');olVinculo()}}

/* ---------- boot ---------- */
boot=async()=>{F.sort=LS.get('edx-sort','sessao');$('#fsort').value=F.sort;open(LS.get('edx-cur','exemplo'));
  if(!OL){$('#sync').textContent='Abra pelo menu do Olimpo para usar sua conta';return}
  if(!SB){$('#sync').textContent='Disponível só para contas na nuvem do Olimpo (a conta de teste não guarda no servidor)';renderChat();return}
  $('#sync').textContent='Conectando…';
  try{const {data}=await SB.auth.getUser();UID=data&&data.user&&data.user.id;if(!UID)throw new Error('Sessão expirada: entre de novo no Olimpo');
    listing=await store.list();const p=await SB.from('leitor_edital_perfil').select('texto').maybeSingle();if(p.data&&p.data.texto)profile=p.data.texto;
    assets=PDFS;sample=claudeSample;$('#sync').textContent='Histórico salvo na sua conta do Olimpo';await checaAgente()}
  catch(err){listing=[];$('#sync').textContent='Servidor indisponível: '+sbErr(err)}
  const agora=Date.now();listing.forEach(e=>{if(e.status==='analisando'){if(agora-(e._upd||0)>15*60e3){e.status='erro';e.err='A análise foi interrompida (página fechada). Clique em tentar de novo.'}else vigiar(e.id)}});
  open(LS.get('edx-cur','exemplo'));renderChat()};
