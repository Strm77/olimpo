/* ===== Adaptador Olimpo: troca o armazenamento do artifact (window.claude) pela API REST =====
   Injetado no fim do script da página, antes de boot(). Reatribui apenas a camada de dados e do agente;
   toda a interface (abas, CRUD, filtros, gaveta do chat) continua igual ao protótipo. */
const API=(window.LEITOR_API_BASE||'/api');
const req=async(p,o={})=>{const r=await fetch(API+p,{credentials:'include',...o,headers:{...(o.body&&!(o.body instanceof FormData)?{'Content-Type':'application/json'}:{}),...(o.headers||{})}});if(!r.ok){let m='Erro '+r.status;try{m=(await r.json()).erro||m}catch(e){}throw new Error(m)}return r.status===204?null:r.json()};
const CAMPOS=['nome','nota','marks','check','decisao','log'];
sample=true;db=null;assets=null;
store.list=async()=>(await req('/editais')).filter(x=>x&&x.type==='edital');
store.flush=async function(id){if(this.busy[id]){this.t[id]=setTimeout(()=>this.flush(id),300);return}const e=this.pend[id];if(!e)return;delete this.pend[id];this.busy[id]=1;
  try{const body={};for(const k of CAMPOS)if(k in e)body[k]=e[k];if(body.decisao&&!body.decisao.nota)body.decisao.nota='';await req('/editais/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify(body)})}catch(err){toast('Não foi possível salvar: '+err.message)}finally{this.busy[id]=0}};
store.del=async e=>{await req('/editais/'+encodeURIComponent(e.id),{method:'DELETE'});delete PG[e.id]};
store.msgs=async id=>id==='exemplo'?(MEM.exemplo||(MEM.exemplo=[])):(await req('/editais/'+encodeURIComponent(id)+'/mensagens'));
store.addMsg=async()=>{};
store.pages=async e=>{if(PG[e.id])return PG[e.id];try{const p=await req('/editais/'+encodeURIComponent(e.id)+'/paginas');if(p&&p.length)PG[e.id]=p;return PG[e.id]||null}catch(err){return null}};

/* Arquivos: link para o PDF original servido pela API */
const _vReg=vReg;vReg=E=>_vReg({...E,files:(E.files||[]).map((f,i)=>E.example?f:{...f,pdfId:null,_url:API+'/editais/'+encodeURIComponent(E.id)+'/arquivos/'+i})}).replace(/<li>([^<]*) · (\d+) páginas<\/li>/g,(m,n,p)=>{const f=(E.files||[]).find(x=>esc(x.name)===n);if(E.example||!f)return m;const i=E.files.indexOf(f);return `<li><a href="${esc(API+'/editais/'+encodeURIComponent(E.id)+'/arquivos/'+i)}" target="_blank" rel="noopener" style="color:var(--lime)">${n}</a> · ${p} páginas</li>`});

/* Acompanha a análise no servidor (status + progresso das 3 etapas) */
const vigiando=new Set();
async function vigiar(id){if(vigiando.has(id))return;vigiando.add(id);try{for(;;){await new Promise(r=>setTimeout(r,3000));let s;try{s=await req('/editais/'+encodeURIComponent(id))}catch(err){if(/404/.test(err.message)||/não encontrada/.test(err.message))break;continue}
  const i=listing.findIndex(x=>x.id===id);if(i<0)break;const loc=listing[i];Object.assign(loc,{status:s.status,err:s.err,analysis:s.analysis,partial:s.partial,log:s.log,nPages:s.nPages});loc._st=s.progresso||{};
  if(cur&&cur.id===id){if(s.status==='analisando')renderAnalysis();else renderAll()}else if(s.status!=='analisando')renderAll();
  if(s.status!=='analisando'){delete loc._st;if(s.status==='pronto')toast('Análise pronta: '+loc.nome);break}}}finally{vigiando.delete(id)}}

/* CREATE: envia os PDFs; a extração e a análise acontecem no servidor */
$('#goNew').onclick=async()=>{if(!files.length)return;$('#goNew').disabled=true;profile=$('#perfil').value.trim();
  const st=$('#steps');st.hidden=false;st.innerHTML='<li class="run"><i></i>Enviando e lendo o PDF…</li>';
  const fd=new FormData();files.forEach(f=>fd.append('arquivos',f,f.name));fd.append('nome',$('#nome').value.trim());fd.append('perfil',profile);
  try{const e=await req('/editais',{method:'POST',body:fd});e._st={};listing.unshift(e);$('#dNew').close();tab='bate';open(e.id,true);vigiar(e.id)}
  catch(err){st.innerHTML=`<li class="err"><i></i>${esc(err.message)}</li>`;$('#goNew').disabled=false}};

/* UPDATE: refazer análise */
redo=async()=>{const E=cur;if(!E||E.example)return;try{await req('/editais/'+encodeURIComponent(E.id)+'/reanalisar',{method:'POST'});E.status='analisando';E._st={};renderAll();vigiar(E.id)}catch(err){toast(err.message)}};

/* DELETE em lote: uma chamada só */
$('#delYes').onclick=async()=>{const L=toDel;$('#delYes').disabled=true;$('#delYes').textContent='Excluindo…';let fail=0;
  for(const e of L.filter(x=>x.example)){hideEx=true;LS.set('edx-hideEx',true)}
  const reais=L.filter(x=>!x.example);
  try{if(reais.length>1)await req('/editais/excluir-lote',{method:'POST',body:JSON.stringify({ids:reais.map(x=>x.id)})});else if(reais.length)await store.del(reais[0]);reais.forEach(e=>{clearTimeout(store.t[e.id]);delete store.pend[e.id];delete PG[e.id]});listing=listing.filter(x=>!reais.includes(x))}catch(err){fail=reais.length}
  sel.clear();selMode=false;$('#dDel').close();if(!all().includes(cur))cur=null;open(cur?.id);
  toast(fail?'Não foi possível excluir: tente de novo':L.length===1?'Análise excluída':L.length+' análises excluídas',L.some(e=>e.example)?['Mostrar exemplo',()=>{hideEx=false;LS.set('edx-hideEx',false);renderAll()}]:null)};

/* CHAT: Server-Sent Events via fetch (POST) */
send=async q=>{if(!q||busy||!cur)return;if(cur.example){toast('O exemplo é fictício: envie um edital para conversar com o agente');return}busy=true;const E=cur;
  msgs.push({role:'user',text:q,at:Date.now()});const am={role:'assistant',text:'Lendo o edital…',at:Date.now()};msgs.push(am);renderChat();
  const pinta=()=>{if(cur===E){const x=$('#msgs').lastElementChild;if(x)x.innerHTML=md(am.text);$('#msgs').scrollTop=1e9}};
  try{const r=await fetch(API+'/editais/'+encodeURIComponent(E.id)+'/chat',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({pergunta:q})});
    if(!r.ok){let m='Erro '+r.status;try{m=(await r.json()).erro||m}catch(e){}throw new Error(m)}
    const rd=r.body.getReader(),dec=new TextDecoder();let buf='';
    for(;;){const {value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;while((i=buf.indexOf('\n\n'))>-1){const bloco=buf.slice(0,i);buf=buf.slice(i+2);const ev=(/^event: (.*)$/m.exec(bloco)||[])[1],dt=(/^data: (.*)$/m.exec(bloco)||[])[1];if(!dt)continue;const d=JSON.parse(dt);
      if(ev==='texto'){am.text=d.texto;pinta()}else if(ev==='fim'){am.text=d.text}else if(ev==='erro'){am.text=d.erro}}}
  }catch(err){am.text='Não consegui responder: '+err.message}
  busy=false;if(cur===E)renderChat()};

/* BOOT */
boot=async()=>{F.sort=LS.get('edx-sort','sessao');$('#fsort').value=F.sort;$('#sync').textContent='Conectando…';
  try{listing=await store.list();try{profile=(await req('/perfil')).texto||''}catch(e){}$('#sync').textContent='Histórico salvo no servidor'}catch(err){listing=[];$('#sync').textContent='Servidor indisponível: '+err.message}
  open(LS.get('edx-cur','exemplo'));renderChat();listing.filter(e=>e.status==='analisando').forEach(e=>vigiar(e.id))};
