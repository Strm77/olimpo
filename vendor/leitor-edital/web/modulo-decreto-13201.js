/* ===== Módulo Decreto nº 13.201/2026: Política de Governança de Dados do Poder Executivo Federal =====
   Injetado depois do adaptador do Olimpo, antes de boot() (ver scripts/build-leitor.mjs).
   - Leitura por regras: procura no texto do edital (todas as páginas) os temas do decreto, com a página de origem.
     Funciona em qualquer análise: feita aqui, trazida do Analista de editais (Claude) ou o exemplo.
   - Leitura do agente (opcional): quando a análise roda pelo Claude daqui, a parte "d" (prompt PD) lê o edital
     à luz do decreto; o resultado aparece junto da leitura por regras.
   - Aba "Dados · Decreto 13.201": campos por tema, alertas, checklist de adequação e esclarecimentos sugeridos.
   - Alerta no Bate-pronto (GO/NO-GO): conflito, atenção ou oportunidade em relação ao decreto.
   - Referência rápida (botão no topo) e pauta comercial copiável para clientes públicos (ex.: Stefanini Day de dados na PF).
   Os números de artigo ficam "a conferir" até o texto oficial ser lido: nada aqui inventa artigo. */

const D13={
  nome:'Decreto nº 13.201, de 9 de dezembro de 2026',
  curto:'Decreto 13.201/2026',
  /* data usada para contar os prazos; confirme a data de publicação no DOU */
  base:'2026-12-09',
  /* artigos: preencher quando o texto oficial for conferido (deixe '' enquanto não conferir) */
  art:{executivo:'',curadores:'',interoperabilidade:'',compartilhamento:'',referencia:'',externo:'',prazos:'',revoga:'',dadosAbertos:''}
};
const D13_PRAZOS=[
  {dias:30,o:'Designar o Executivo de Dados (Chief Data Officer) e os curadores de dados em cada órgão',k:'executivo'},
  {dias:60,o:'Instalar o comitê central da Política de Governança de Dados',k:'prazos'},
  {dias:90,o:'Instalar o grupo técnico',k:'prazos'},
  {dias:120,o:'Publicar a política interna de governança de dados do órgão',k:'prazos'},
  {dias:180,o:'Regra de dados em ambiente externo (inclusive nuvem internacional) passa a valer para contratos firmados a partir daqui',k:'externo'}];
const d13Dia=n=>{const d=parseD(D13.base);d.setDate(d.getDate()+n);return d};
const D13_EXTERNO=()=>d13Dia(180);
const artRef=k=>D13.art[k]?D13.art[k]:'artigo a conferir';

/* ---------- leitura por regras ---------- */
/* normaliza sem mudar o tamanho do texto (1 unidade -> 1 unidade), para recortar o trecho original */
const nrm1=s=>{let o='';for(const ch of String(s||''))o+=ch.length>1?ch:(ch.normalize('NFD')[0]||ch).toLowerCase()[0];return o};
const D13_TEMAS=[
  {id:'governanca',t:'Governança de dados',q:'O edital trata governança, catálogo, qualidade ou gestão de dados?',
    re:/governanca de dados|politica de (governanca de )?dados|gestao de dados|data governance|catalogo de dados|metadados|qualidade de? dados|maturidade (em|de) dados|arquitetura de dados/g},
  {id:'executivo',t:'Executivo de Dados e curadores',q:'Há papel de Executivo de Dados (CDO), curador ou comitê de governança?',
    re:/executivo de dados|chief data officer|\bcdo\b|curador(es|as|a)? de dados|curadoria de dados|data stewards?|gestor(es)? de dados|comite de governanca digital|comite de governanca de dados/g},
  {id:'interoperabilidade',t:'Interoperabilidade',q:'Exige integração entre sistemas ou órgãos, APIs ou padrões de troca?',
    re:/interoperabilidade|interoperave(l|is)|integracao (entre|com) (os )?(sistemas|orgaos|bases)|barramento de (servicos|integracao)|\bapis? (rest|de integracao)\b|web ?services?|conecta ?gov|troca de dados|padroes? de integracao|e-?ping/g},
  {id:'compartilhamento',t:'Compartilhamento de dados',q:'Prevê compartilhar dados com outros órgãos ou terceiros?',
    re:/compartilhamento de (dados|informacoes)|compartilhar (os )?dados|dados compartilhados|niveis? de compartilhamento|cessao de dados|acordo de cooperacao tecnica|uso compartilhado de dados/g},
  {id:'referencia',t:'Registros de referência',q:'Usa ou cria cadastros base, dados mestres ou registros de referência?',
    re:/registros? de referencia|cadastros? base|base(s)? de referencia|dados mestres?|master data|gestao de dados mestres|\bmdm\b|cadastro base do cidadao/g},
  {id:'nuvem',t:'Hospedagem em nuvem ou ambiente externo',q:'Os dados serão hospedados fora do órgão (nuvem, data center de terceiro)?',
    re:/computacao em nuvem|servicos? de (computacao em )?nuvem|\bnuvem (publica|privada|hibrida|de governo)|\bnuvem\b|\bcloud\b|\biaas\b|\bpaas\b|\bsaas\b|multinuvem|multicloud|ambiente externo|data ?centers? (do|da) (contratada|fornecedor|provedor)|hospedagem (de|dos|em)|provedores? de (servicos? de )?nuvem/g},
  {id:'internacional',t:'Nuvem internacional ou dados fora do país',q:'Admite ou exige dados armazenados/processados fora do Brasil?',
    re:/fora do (pais|territorio nacional|brasil)|no exterior|regi(ao|oes) (fora do brasil|internacionais?|no exterior)|nuvem internacional|provedor estrangeiro|cloud act|jurisdicao estrangeira|transferencia internacional de dados/g},
  {id:'soberania',t:'Soberania e localização dos dados',q:'Exige dados no Brasil, sob jurisdição brasileira?',
    re:/soberania (de |dos |digital|nacional|de dados)|territorio (nacional|brasileiro)|localizacao (dos|de) dados|residencia (dos|de) dados|data residency|(armazenad|hospedad|mantid)[oa]s? (exclusivamente )?(no brasil|em territorio)|jurisdicao brasileira|legislacao brasileira/g},
  {id:'backup',t:'Cópias de segurança no Brasil',q:'Pede cópias de segurança (backup) e onde ficam?',
    re:/copias? de seguranca|\bbackups?\b|replicacao (de|dos) dados|recuperacao de desastres?|disaster recovery|site (secundario|de contingencia)|continuidade de negocio/g},
  {id:'restricao',t:'Dados com restrição de acesso',q:'Há dados sigilosos, pessoais sensíveis ou classificados no escopo?',
    re:/sigilos[oa]s?|informac(ao|oes) classificadas?|classificacao (da|de) informac|grau de sigilo|restricao de acesso|acesso restrito|dados pessoais sensiveis|segredo de justica|inqueritos?|investigac(ao|oes) (criminal|policial|policiais|criminais)|atividade de inteligencia|dados de inteligencia|seguranca publica|lei (n[ºo°.]* ?)?12\.?527|lei (n[ºo°.]* ?)?13\.?709|\blgpd\b|\blai\b/g},
  {id:'abertos',t:'Dados abertos',q:'Prevê publicação ou plano de dados abertos?',
    re:/dados abertos|plano de dados abertos|\bpda\b|decreto (n[ºo°.]* ?)?8\.?777/g},
  {id:'normas',t:'Normas citadas',q:'O edital cita o Decreto 13.201/2026 ou o revogado 10.046/2019?',
    re:/decreto (n[ºo°.]* ?)?(13\.?201|10\.?046)|politica de governanca de dados do poder executivo federal/g}];
const RE_OPORT=/governanca de dados|catalogo de dados|curadoria|qualidade de dados|gestao de dados|interoperabilidade|business intelligence|\bbi\b|ciencia de dados|analytics|data ?lake|lakehouse|data warehouse|engenharia de dados|inteligencia artificial|dados abertos|dados mestres|mdm/;
const RE_FED=/policia federal|ministerio d[aoe]s? (?!publico)|universidade federal|instituto federal|agencia nacional|autarquia federal|fundacao (publica )?federal|governo federal|poder executivo federal|receita federal|advocacia-?geral da uniao|controladoria-?geral da uniao|\buasg\b|administracao publica federal|instituto nacional|departamento nacional|superintendencia (regional )?(da|do) /;
const RE_FORTE=/sigilos|classificad|grau de sigilo|restricao de acesso|acesso restrito|sensiveis|segredo de justica|inquerito|investigac|inteligencia|seguranca publica/;
const RE_NAOFED=/distrito federal|\bgdf\b|companhia (estadual|municipal|de saneamento)|prefeitura|municipio de|governo do estado|secretaria (de )?estado|estado d[aoe] [a-z]+(?! federal)|tribunal|camara (municipal|dos deputados)|assembleia legislativa|ministerio publico|senado federal|defensoria/;

const D13C=new WeakMap();
function d13Ler(E){
  const P=PG[E.id];if(!P)return null;
  const hit=D13C.get(P);if(hit&&hit.E===E)return hit.r;
  const extra=[E.analysis?.a?.resumo?.orgao,E.analysis?.a?.resumo?.objeto,E.analysis?.c?.objeto?.resumo].filter(Boolean).join(' · ');
  const res={};for(const T of D13_TEMAS)res[T.id]=[];
  for(const p of P){const tx=String(p.text||''),n=nrm1(tx);
    for(const T of D13_TEMAS){const L=res[T.id];if(L.length>=6)continue;T.re.lastIndex=0;let m,last=-999,k=0;
      while((m=T.re.exec(n))&&k<3){if(m.index-last<300){continue}last=m.index;k++;
        const a=Math.max(0,m.index-140),b=Math.min(tx.length,m.index+m[0].length+180);
        L.push({p:p.n,file:p.file,termo:tx.substr(m.index,m[0].length),trecho:(a?'…':'')+tx.slice(a,b).replace(/\s+/g,' ').trim()+(b<tx.length?'…':'')});
        if(L.length>=6)break}}}
  const ini=nrm1(P.slice(0,3).map(p=>p.text).join(' ')+' '+extra);
  const esfera=RE_NAOFED.test(nrm1(E.analysis?.a?.resumo?.orgao||''))?'outra':RE_FED.test(ini)?'federal':RE_NAOFED.test(ini)?'outra':'indefinida';
  const objN=nrm1(extra+' '+P.slice(0,2).map(p=>p.text).join(' '));
  const cit=res.normas.map(h=>nrm1(h.termo));
  const r={res,esfera,restrito:res.restricao.some(h=>RE_FORTE.test(nrm1(h.termo))),oport:RE_OPORT.test(objN),cita13201:cit.some(t=>/13\.?201|politica de governanca/.test(t)),cita10046:cit.some(t=>/10\.?046/.test(t))};
  r.alertas=d13Alertas(E,r);
  D13C.set(P,{E,r});return r}

/* conflitos, atenções e oportunidades a partir do que foi encontrado */
function d13Alertas(E,r){const R=r.res,A=[],has=k=>R[k].length>0,pg=k=>R[k][0]?'p. '+R[k][0].p:'';
  const sess=parseD(E.analysis?.a?.resumo?.sessaoData),ext=D13_EXTERNO();
  const fora=r.esfera==='outra';
  if(has('nuvem')&&has('internacional'))A.push({n:'conflito',t:'Admite dados fora do país ou nuvem internacional',d:`O decreto só permite dados governamentais em ambiente externo, inclusive nuvem internacional, com três condições ao mesmo tempo: dados sem restrição de acesso, decisão fundamentada do Comitê de Governança Digital com análise de riscos e cópias de segurança no território nacional (${artRef('externo')}).`,f:pg('internacional')});
  if(has('nuvem')&&r.restrito)A.push({n:'conflito',t:'Ambiente externo com dados de acesso restrito',d:'O edital fala em nuvem ou hospedagem externa e também em dados sigilosos, classificados, pessoais sensíveis ou de investigação. Pelo decreto, dados com restrição de acesso não podem ir para ambiente externo: confirme quais dados irão para a nuvem e onde.',f:pg('restricao')});
  else if(has('nuvem')&&has('restricao'))A.push({n:'atencao',t:'Ambiente externo com dados pessoais',d:'O edital prevê nuvem ou hospedagem externa e trata dados pessoais (LGPD). Confirme a classificação de acesso: dados com restrição não podem ir para ambiente externo pelo decreto.',f:pg('restricao')});
  if(has('nuvem')&&!has('backup'))A.push({n:'atencao',t:'Nuvem sem regra de cópia de segurança',d:'O edital prevê ambiente externo, mas não foi localizada exigência de cópias de segurança. O decreto exige cópias no território nacional para dados em ambiente externo.',f:pg('nuvem')});
  else if(has('nuvem')&&!has('soberania'))A.push({n:'atencao',t:'Nuvem sem localização dos dados',d:'Há ambiente externo e backup, mas o edital não diz que dados e cópias ficam no Brasil. Vale pedir esclarecimento sobre a localização.',f:pg('nuvem')});
  if(has('nuvem')&&sess)A.push({n:sess>=ext?'atencao':'info',t:sess>=ext?'Contrato sob a regra de ambiente externo':'Contrato antes da regra de ambiente externo',d:sess>=ext?`A sessão é em ${fmtD(sess)}; o contrato será firmado com a regra de ambiente externo valendo (contratos a partir de ${fmtD(ext)}, ${artRef('externo')}).`:`A sessão é em ${fmtD(sess)}, antes de ${fmtD(ext)}. A regra de ambiente externo vale para contratos firmados depois dessa data: prorrogações e aditivos futuros podem precisar de adequação.`,f:''});
  if(r.cita10046)A.push({n:'atencao',t:'Cita o Decreto 10.046/2019, revogado',d:`O Decreto 10.046/2019 foi revogado pelo ${D13.curto} (${artRef('revoga')}). Pergunte ao órgão se as regras de compartilhamento passam a seguir o novo decreto.`,f:pg('normas')});
  if(r.cita13201)A.push({n:'alinhado',t:'Edital já cita o Decreto 13.201/2026',d:'O órgão já referencia a nova política: a proposta pode mostrar aderência direta aos papéis, prazos e regras do decreto.',f:pg('normas')});
  if(r.oport||has('governanca')||has('executivo')||has('referencia')||has('interoperabilidade'))A.push({n:'oportunidade',t:fora?'Pauta de dados (referência para fora do Executivo federal)':'Oportunidade ligada à adequação do órgão ao decreto',d:fora?'O decreto vale para o Executivo federal; para este órgão ele serve de referência de boas práticas. O objeto toca governança, integração ou analytics de dados: dá para posicionar a oferta usando a pauta do decreto.':`O objeto toca governança, integração ou analytics de dados. O órgão tem prazos curtos para se adequar (Executivo de Dados em 30 dias, política interna em 120): diagnóstico de maturidade, catálogo e curadoria, interoperabilidade e arquitetura soberana são entregas naturais.`,f:pg('governanca')||pg('interoperabilidade')});
  if(fora&&A.length)A.forEach(a=>{if(a.n==='conflito')a.n='atencao'});
  return A}
const d13Estado=r=>!r?null:r.alertas.some(a=>a.n==='conflito')?'conflito':r.alertas.some(a=>a.n==='atencao')?'atencao':r.alertas.some(a=>a.n==='alinhado'||a.n==='oportunidade')?'alinhado':'neutro';
const D13_COR={conflito:'var(--bad)',atencao:'var(--warn)',alinhado:'var(--lime)',oportunidade:'var(--lime)',info:'var(--s3)',neutro:'var(--s3)'};
const D13_TXT={conflito:'Conflito com o decreto',atencao:'Pede atenção ao decreto',alinhado:'Alinhado ao decreto · oportunidade',neutro:'Sem exigências de dados localizadas'};
const D13_SEV={conflito:'alta',atencao:'media',alinhado:'baixa',oportunidade:'baixa',info:'baixa'};

/* carrega as páginas quando faltam e redesenha */
const d13Pend=new Set();
function d13(E){if(!E)return null;if(PG[E.id])return d13Ler(E);if(!d13Pend.has(E.id)){d13Pend.add(E.id);store.pages(E).then(()=>{d13Pend.delete(E.id);if(cur===E)renderAll()}).catch(()=>d13Pend.delete(E.id))}return undefined}

/* status padrão de cada tema (o usuário pode trocar clicando, como nos demais campos) */
function d13Status(id,r){const R=r.res,h=R[id].length>0;
  if(id==='internacional')return h?'impeditivo':'ok';
  if(id==='restricao')return h?(R.nuvem.length&&r.restrito?'impeditivo':'atencao'):'verificar';
  if(id==='nuvem')return h?(r.restrito||R.internacional.length?'impeditivo':'atencao'):'na';
  if(id==='backup')return R.nuvem.length?(h?(R.soberania.length?'ok':'atencao'):'atencao'):(h?'ok':'na');
  if(id==='soberania')return h?'ok':(R.nuvem.length?'atencao':'na');
  if(id==='normas')return r.cita10046&&!r.cita13201?'atencao':h?'ok':'na';
  return h?'verificar':'na'}

/* ---------- leitura do agente (parte "d", quando a análise roda pelo Claude daqui) ---------- */
const PD=`${BASE}\nTarefa: ler o edital à luz do ${D13.nome}, que institui a Política de Governança de Dados do Poder Executivo Federal (administração direta, autárquica e fundacional): Executivo de Dados (Chief Data Officer) e curadores de dados em cada órgão; dados como ativos estratégicos e de soberania nacional; regras de interoperabilidade e compartilhamento entre órgãos; registros de referência; dados em ambiente externo, inclusive nuvem internacional, só com três condições simultâneas (dados sem restrição de acesso, decisão fundamentada do Comitê de Governança Digital com análise de riscos, cópias de segurança no território nacional), valendo para contratos firmados 180 dias após a publicação; prazos de 30, 60, 90 e 120 dias para designar executivos, comitê central, grupo técnico e política interna; revoga o Decreto 10.046/2019 e altera o Decreto 8.777/2016 (dados abertos). Não cite números de artigo do decreto.\nDevolva SOMENTE um JSON válido:\n{"aplicavel":"sim|nao|incerto","esfera":"federal|estadual|municipal|outro","porque":"uma frase","itens":[{"tema":"governanca|executivo|interoperabilidade|compartilhamento|referencia|nuvem|internacional|soberania|backup|restricao|abertos|prazos","exigencia":"o que o edital pede","fonte":"p. N","status":"ok|atencao|impeditivo|verificar"}],"conflitos":[{"titulo":"","detalhe":"","fonte":""}],"oportunidades":[{"titulo":"","detalhe":"","fonte":""}],"perguntas":["pedido de esclarecimento sobre dados"]}\nconflitos: exigências que contrariam o decreto (ex.: nuvem externa para dados restritos, dados fora do país sem cópia no Brasil, base no decreto revogado). oportunidades: onde a adequação do órgão ao decreto vira demanda (governança, catálogo, curadoria, interoperabilidade, analytics, arquitetura soberana). Se o edital não tratar de dados, devolva listas vazias.`;
const _runD=runAnalysis;
runAnalysis=async(E,step)=>{await _runD(E,step);if(E.status!=='pronto'||!sample)return;
  const lb='Governança de dados · Decreto 13.201';E.status='analisando';step('d','run',lb);
  try{const pages=await store.pages(E);const c=ctx(pages);const r=await sample(PD+PERF()+'\n\nDOCUMENTO:\n'+c.text,{tools:tools(pages),modelTier:'default'});E.analysis.d=parseJ(r.text);step('d','ok',lb)}
  catch(err){step('d','err',lb+' — '+(err?.message||'falhou'));E.log=(E.log||[]).concat({at:Date.now(),ev:'Leitura do decreto pelo agente falhou: '+(err?.message||'')}).slice(-60)}
  finally{E.status='pronto'}};

/* ---------- checklist de adequação ---------- */
function d13Checklist(r){const R=r.res,h=k=>R[k].length>0;return[
  {k:'d13.1',t:'Confirmar se o órgão é do Executivo federal (direta, autárquica ou fundacional) e se o decreto se aplica',on:true},
  {k:'d13.2',t:'Classificar os dados do contrato: há dados sigilosos, pessoais sensíveis ou com restrição de acesso?',on:h('restricao')||h('nuvem')},
  {k:'d13.3',t:'Se houver nuvem ou ambiente externo: os dados são sem restrição de acesso?',on:h('nuvem')},
  {k:'d13.4',t:'Se houver nuvem ou ambiente externo: existe decisão fundamentada do Comitê de Governança Digital com análise de riscos?',on:h('nuvem')},
  {k:'d13.5',t:'Se houver nuvem ou ambiente externo: as cópias de segurança ficam no território nacional?',on:h('nuvem')||h('backup')},
  {k:'d13.6',t:`Data prevista de assinatura do contrato: antes ou depois de ${fmtD(D13_EXTERNO())} (regra de ambiente externo)?`,on:h('nuvem')},
  {k:'d13.7',t:'A solução proposta atende interoperabilidade (APIs, padrões, integração com outros órgãos)?',on:h('interoperabilidade')||h('compartilhamento')},
  {k:'d13.8',t:'Mapear registros de referência e cadastros base que a solução usa ou alimenta',on:h('referencia')},
  {k:'d13.9',t:'Identificar o Executivo de Dados e os curadores do órgão (designação em 30 dias)',on:true},
  {k:'d13.10',t:'Verificar se o órgão já tem política interna de governança de dados (prazo de 120 dias)',on:h('governanca')||r.oport},
  {k:'d13.11',t:'Se o edital citar o Decreto 10.046/2019: pedir esclarecimento sobre a troca pelo 13.201',on:r.cita10046},
  {k:'d13.12',t:'Conferir obrigações de dados abertos (Decreto 8.777/2016, alterado pelo novo decreto)',on:h('abertos')}].sort((a,b)=>b.on-a.on)}
function d13Perguntas(r){const R=r.res,h=k=>R[k].length>0,Q=[];
  if(h('nuvem'))Q.push('Quais dados serão hospedados em ambiente externo (nuvem) e qual a classificação de acesso de cada conjunto?','A hospedagem em ambiente externo tem decisão fundamentada do Comitê de Governança Digital, com análise de riscos, nos termos do Decreto 13.201/2026?','As cópias de segurança devem ficar em território nacional? Em qual região/data center?');
  if(h('internacional'))Q.push('O edital admite armazenamento ou processamento fora do Brasil? Para quais dados?');
  if(r.cita10046)Q.push('O edital cita o Decreto 10.046/2019, revogado pelo Decreto 13.201/2026. As regras de compartilhamento passam a seguir o novo decreto?');
  if(h('interoperabilidade')||h('compartilhamento'))Q.push('Quais sistemas e órgãos deverão ser integrados, e com quais padrões de interoperabilidade?');
  if(h('referencia'))Q.push('Quais registros de referência (cadastros base) a solução deve consumir ou manter?');
  if(r.oport||h('governanca'))Q.push('O órgão já designou o Executivo de Dados e os curadores previstos no Decreto 13.201/2026? Eles participarão da fiscalização do contrato?');
  return Q}

/* ---------- aba "Dados · Decreto 13.201" ---------- */
const srcP=n=>`<button class="src" data-p="${n}" title="Abrir a página no edital">p. ${n}</button>`;
function vDados(E){const r=d13(E);
  if(r===undefined)return`<div class="box"><h3>Lendo o texto do edital…</h3><span class="lab">Procurando exigências ligadas ao ${esc(D13.curto)}.</span></div>`;
  if(r===null)return`<div class="box"><h3>Texto do edital indisponível</h3><span class="lab">Sem as páginas não dá para procurar as exigências de dados.</span></div>`;
  const st=d13Estado(r),c=E.check||{},CL=d13Checklist(r),nOk=CL.filter(i=>c[i.k]).length,Q=d13Perguntas(r),D=E.analysis?.d;
  const esf={federal:'Órgão do Executivo federal: o decreto se aplica.',outra:'Órgão fora do Executivo federal: o decreto não obriga, mas serve de referência.',indefinida:'Não deu para saber a esfera do órgão: confirme se é do Executivo federal.'}[r.esfera];
  return`<div class="grid2"><div class="box" style="border-color:${D13_COR[st]}"><span class="lab">${esc(D13.nome)}</span><div class="verd" style="color:${st==='neutro'?'var(--ink)':D13_COR[st]}">${D13_TXT[st]}</div><p class="lab" style="margin:6px 0 0">${esc(esf)}</p><div class="row-end" style="justify-content:flex-start;margin-top:12px"><button class="pbtn sm" data-d13="ref">Referência do decreto</button><button class="pbtn sm lime" data-d13="pauta">Pauta para o cliente</button></div></div>
  <div class="box"><h3>Alertas</h3><span class="lab">Conflitos e oportunidades em relação ao decreto</span>${r.alertas.map(a=>`<div class="risk"><span class="sev ${D13_SEV[a.n]}" style="${a.n==='alinhado'||a.n==='oportunidade'?'background:var(--lime);color:var(--onl)':''}">${{conflito:'conflito',atencao:'atenção',alinhado:'alinhado',oportunidade:'oportunidade',info:'prazo'}[a.n]}</span><div><b>${esc(a.t)}</b><p>${esc(a.d)}</p>${a.f?src(a.f):''}</div></div>`).join('')||'<p class="empty">Nada do decreto localizado neste edital.</p>'}</div></div>
  ${D?`<div class="box"><h3>Leitura do agente</h3><span class="lab">${esc(D.porque||'')}</span>${(D.conflitos||[]).map(x=>`<div class="risk"><span class="sev alta">conflito</span><div><b>${esc(x.titulo)}</b><p>${esc(x.detalhe)}</p>${src(x.fonte)}</div></div>`).join('')}${(D.oportunidades||[]).map(x=>`<div class="risk"><span class="sev baixa" style="background:var(--lime);color:var(--onl)">oportunidade</span><div><b>${esc(x.titulo)}</b><p>${esc(x.detalhe)}</p>${src(x.fonte)}</div></div>`).join('')}${(D.itens||[]).length?`<div class="scroll"><table class="stack"><thead><tr><th>Tema</th><th>Exigência</th><th>Fonte</th><th>Status</th></tr></thead><tbody>${D.itens.map((it,i)=>{const key='d13ag.'+i;return`<tr><td><b>${esc((D13_TEMAS.find(t=>t.id===it.tema)||{t:it.tema}).t)}</b></td><td>${esc(it.exigencia)}</td><td>${src(it.fonte)}</td><td>${pill(mk(key,it.status),key)}</td></tr>`}).join('')}</tbody></table></div>`:''}</div>`:''}
  <div class="box"><h3>Campos de governança de dados</h3><span class="lab">Leitura por regras em todas as ${esc(E.nPages||'')} páginas. Clique no status para alterá-lo; abra a página para conferir o trecho.</span><div class="scroll"><table class="stack"><thead><tr><th>Campo</th><th>O que o edital diz</th><th>Fonte</th><th>Status</th></tr></thead><tbody>${D13_TEMAS.map(T=>{const L=r.res[T.id],key='d13.'+T.id;return`<tr><td><b>${esc(T.t)}</b><small>${esc(T.q)}</small></td><td>${L.length?L.slice(0,2).map(h=>`<span style="display:block;margin-bottom:6px">${esc(h.trecho)}</span>`).join(''):'<span class="nosrc">Não localizado no edital</span>'}</td><td>${[...new Set(L.map(h=>h.p))].slice(0,4).map(srcP).join(' ')||'—'}</td><td>${pill(mk(key,d13Status(T.id,r)),key)}</td></tr>`}).join('')}
  <tr><td><b>Prazos de adequação</b><small>O que o órgão precisa cumprir</small></td><td>${D13_PRAZOS.map(p=>`<span style="display:block">${esc(fmtD(d13Dia(p.dias)))} · ${p.dias} dias · ${esc(p.o)}</span>`).join('')}</td><td><span class="nosrc">${esc(D13.curto)}</span></td><td>${pill('verificar')}</td></tr></tbody></table></div></div>
  <div class="grid2"><div class="box"><h3>Checklist do decreto · ${nOk} de ${CL.length}</h3><div class="prog"><i style="width:${CL.length?nOk/CL.length*100:0}%"></i></div>${CL.map(i=>`<label class="ck ${c[i.k]?'done':''}" style="${i.on?'':'opacity:.55'}"><input type="checkbox" data-ck="${i.k}" ${c[i.k]?'checked':''}><span style="flex:1">${esc(i.t)}</span>${i.on?'<span class="tag">aplica-se</span>':''}</label>`).join('')}</div>
  <div class="box"><h3>Esclarecimentos sobre dados</h3><span class="lab">Pedidos prontos para enviar ao órgão</span>${[...Q,...(D?.perguntas||[])].map(q=>`<div class="ck"><span style="flex:1">${esc(q)}</span><button class="pbtn sm" data-copy="${esc(q)}">Copiar</button></div>`).join('')||'<p class="empty">Nenhum pedido sugerido.</p>'}</div></div>`}

/* aba nova, logo depois de "Riscos e impugnação" */
TABS.splice(TABS.findIndex(t=>t[0]==='risco')+1,0,['dados','Dados · Decreto 13.201']);
const _renderAnalysisD=renderAnalysis;
renderAnalysis=function(){_renderAnalysisD.apply(this,arguments);const E=cur,el=$('#analysis');if(!E||!E.analysis?.a||E.status==='analisando')return;
  const r=d13(E),n=r?r.alertas.filter(a=>a.n==='conflito'||a.n==='atencao').length:0,bt=el.querySelector('.tab[data-tab="dados"]');
  if(bt&&n)bt.insertAdjacentHTML('beforeend',`<span class="n" style="${r&&d13Estado(r)==='conflito'?'':'background:var(--warn);color:var(--onl)'}">${n}</span>`);
  if(tab==='dados'){const pn=el.querySelector('[role=tabpanel]');if(pn)pn.innerHTML=vDados(E)}};
/* o passo "d" aparece na lista de progresso enquanto o agente lê */
const _stepsD=renderAnalysis;renderAnalysis=function(){_stepsD.apply(this,arguments);const E=cur;if(!E||E.status!=='analisando'||!E._st?.d)return;const ul=$('#analysis .steps');if(ul&&!ul.querySelector('[data-k=d]'))ul.insertAdjacentHTML('beforeend',`<li data-k="d" class="${E._st.d[0]}"><i></i>${esc(E._st.d[1])}</li>`)};

/* ---------- destaque no Bate-pronto (GO/NO-GO) ---------- */
const _vBateD=vBate;
vBate=E=>{const r=d13(E),st=d13Estado(r);let b='';
  if(r===undefined)b=`<div class="box" style="padding:14px 18px"><span class="lab">${esc(D13.curto)} · lendo o edital…</span></div>`;
  else if(r&&st!=='neutro'){const top=r.alertas.filter(a=>a.n!=='info').slice(0,2);
    b=`<div class="box" style="border:2px solid ${D13_COR[st]};padding:16px 20px"><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><span class="sev ${D13_SEV[st]}" style="${st==='alinhado'?'background:var(--lime);color:var(--onl)':''}">${esc(D13.curto)}</span><b style="font-size:17px;color:${D13_COR[st]}">${D13_TXT[st]}</b><button class="pbtn sm" data-go="dados" style="margin-left:auto">Ver governança de dados ↗</button></div>${top.map(a=>`<p style="margin:8px 0 0;font-size:14px"><b>${esc(a.t)}.</b> <span style="color:var(--mute)">${esc(a.d)}</span> ${a.f?src(a.f):''}</p>`).join('')}${st==='conflito'?'<p class="lab" style="margin-top:8px">Pese esse conflito na decisão: participar só se a exigência for esclarecida ou ajustada.</p>':''}</div>`}
  return b+_vBateD(E)};

/* ---------- referência rápida do decreto ---------- */
const d13Dlg=document.createElement('dialog');d13Dlg.id='dD13';
function d13RefHtml(){const ext=D13_EXTERNO();return`<form class="dlg" method="dialog" style="max-width:760px"><h2>${esc(D13.nome)}</h2>
  <p class="lab">Política de Governança de Dados do Poder Executivo Federal. Revoga o Decreto 10.046/2019 e altera o Decreto 8.777/2016 (dados abertos). Os números dos artigos aparecem como "a conferir" até o texto oficial ser conferido no DOU.</p>
  <div class="scroll" style="max-height:60vh;overflow:auto"><table class="stack"><thead><tr><th>Tema</th><th>O que diz</th><th>Artigo</th></tr></thead><tbody>
  <tr><td><b>A quem se aplica</b></td><td>Órgãos e entidades da administração pública federal direta, autárquica e fundacional.</td><td><span class="nosrc">a conferir</span></td></tr>
  <tr><td><b>Dados como ativo</b></td><td>Dados são ativos estratégicos e de soberania nacional.</td><td><span class="nosrc">a conferir</span></td></tr>
  <tr><td><b>Executivo de Dados e curadores</b></td><td>Cada órgão designa um Executivo de Dados (Chief Data Officer) e curadores de dados.</td><td><span class="nosrc">${esc(artRef('executivo'))}</span></td></tr>
  <tr><td><b>Interoperabilidade e compartilhamento</b></td><td>Regras para interoperabilidade e compartilhamento de dados entre órgãos, com registros de referência.</td><td><span class="nosrc">${esc(artRef('interoperabilidade'))}</span></td></tr>
  <tr><td><b>Ambiente externo e nuvem</b></td><td>Hospedar dados governamentais em ambiente externo, inclusive nuvem internacional, só com as três condições ao mesmo tempo: (1) dados sem restrição de acesso; (2) decisão fundamentada do Comitê de Governança Digital, com análise de riscos; (3) cópias de segurança no território nacional. Vale para contratos firmados a partir de ${esc(fmtD(ext))} (180 dias).</td><td><span class="nosrc">${esc(artRef('externo'))}</span></td></tr>
  <tr><td><b>Normas alteradas</b></td><td>Revoga o Decreto 10.046/2019 (compartilhamento de dados). Altera o Decreto 8.777/2016 para alinhar dados abertos à nova política.</td><td><span class="nosrc">${esc(artRef('revoga'))}</span></td></tr>
  </tbody></table>
  <h3 style="margin:18px 0 6px">Prazos</h3><span class="lab">Contados de ${esc(fmtD(parseD(D13.base)))}. Se a publicação no DOU for em outra data, as datas mudam.</span>
  <ol class="tl">${D13_PRAZOS.map(p=>{const d=d13Dia(p.dias);return`<li class="${d<today()?'past':''}"><div class="d"><b>${esc(fmtD(d).slice(0,5))}</b><span>${d.getFullYear()} · ${p.dias} dias</span></div><div class="ln"><i></i></div><div class="ev"><b>${esc(p.o)}</b><span class="tag">${esc(emDias(d))}</span><span class="nosrc">${esc(artRef(p.k))}</span></div></li>`}).join('')}</ol></div>
  <div class="row-end"><button class="pbtn" type="button" data-d13="pauta">Pauta para o cliente</button><button class="pbtn lime" value="cancel">Fechar</button></div></form>`}

/* ---------- pauta comercial (Stefanini Day de dados, clientes públicos como a PF) ---------- */
function d13Pauta(E){const r=E&&!E.example&&PG[E.id]?d13Ler(E):null;const ext=D13_EXTERNO();
  const L=[`# Governança de dados no Executivo Federal: o que muda com o ${D13.curto}`,'',`Pauta para apresentação a clientes públicos (ex.: Stefanini Day de dados na Polícia Federal, 2027).`,'',
  '## 1. Contexto','- O decreto institui a Política de Governança de Dados do Poder Executivo Federal (administração direta, autárquica e fundacional).','- Dados passam a ser tratados como ativos estratégicos e de soberania nacional.','- Revoga o Decreto 10.046/2019 e alinha os dados abertos (Decreto 8.777/2016) à nova política.','',
  '## 2. O que o órgão precisa fazer, e quando',...D13_PRAZOS.map(p=>`- ${fmtD(d13Dia(p.dias))} (${p.dias} dias): ${p.o}.`),'- Datas contadas de 09/12/2026; confirmar a data de publicação no DOU.','',
  '## 3. Novos papéis','- Executivo de Dados (Chief Data Officer): dono da agenda de dados do órgão.','- Curadores de dados: qualidade, catálogo e regras de uso de cada domínio.','- Comitê de Governança Digital: decide, com análise de riscos, sobre dados em ambiente externo.','',
  '## 4. Nuvem e soberania: a regra das três condições','Dados em ambiente externo, inclusive nuvem internacional, só com as três ao mesmo tempo:','1. Dados sem restrição de acesso.','2. Decisão fundamentada do Comitê de Governança Digital, com análise de riscos.','3. Cópias de segurança no território nacional.',`Vale para contratos firmados a partir de ${fmtD(ext)}.`,'- Para órgãos com dados de investigação, inteligência e dados pessoais sensíveis (como a PF), boa parte dos dados tem restrição de acesso: a arquitetura precisa nascer soberana.','',
  '## 5. Interoperabilidade e registros de referência','- Compartilhamento entre órgãos com regras e níveis definidos.','- Registros de referência (cadastros base) como fonte única e confiável.','',
  '## 6. Como a Stefanini apoia','- Diagnóstico de maturidade em governança de dados e plano de adequação aos prazos do decreto.','- Apoio ao Executivo de Dados: modelo operacional, papéis, comitês e política interna (120 dias).','- Catálogo de dados, metadados, qualidade e curadoria.','- Interoperabilidade: APIs, integração entre sistemas e órgãos, registros de referência.','- Arquitetura de dados soberana: nuvem nacional ou híbrida, classificação de dados e cópias de segurança no Brasil.','- Analytics, BI e ciência de dados sobre uma base governada.','',
  '## 7. Roteiro sugerido (30 · 60 · 90 · 120 · 180 dias)','- 30: designação do Executivo de Dados e curadores; inventário inicial.','- 60/90: instâncias de governança instaladas; classificação dos dados críticos.','- 120: política interna publicada; catálogo e indicadores de qualidade.',`- 180: contratos de nuvem revisados para a regra de ambiente externo (a partir de ${fmtD(ext)}).`,'',
  '## 8. Próximos passos','- Workshop de diagnóstico com a área de dados do órgão.','- Mapa de contratos de nuvem e hospedagem afetados pela regra de 180 dias.','- Proposta de plano de adequação.'];
  if(r&&E){const al=r.alertas.filter(a=>a.n!=='info');L.push('',`## Anexo: o que o edital "${E.nome}" mostra`,...(al.length?al.map(a=>`- ${a.t}${a.f?' ('+a.f+')':''}: ${a.d}`):['- Nenhuma exigência de dados localizada.']),...d13Perguntas(r).map(q=>`- Pergunta ao órgão: ${q}`))}
  return L.join('\n')}
const pautaDlg=document.createElement('dialog');pautaDlg.id='dPauta';
function abrePauta(){const t=d13Pauta(cur);pautaDlg.innerHTML=`<form class="dlg" method="dialog" style="max-width:760px"><h2>Pauta para o cliente</h2><p class="lab">Roteiro de apresentação sobre o ${esc(D13.curto)} para clientes públicos (ex.: Stefanini Day de dados na PF). Copie para slides, e-mail ou documento.${cur&&!cur.example?' O fim traz o que este edital mostra.':''}</p><textarea class="fx" id="pautaTxt" rows="16" style="font:13px ui-monospace,monospace" readonly>${esc(t)}</textarea><div class="row-end"><button class="pbtn" type="button" id="pautaBaixar">Baixar .md</button><button class="pbtn" type="button" id="pautaCopiar">Copiar</button><button class="pbtn lime" value="cancel">Fechar</button></div></form>`;
  if(!pautaDlg.open)pautaDlg.showModal();
  $('#pautaCopiar').onclick=async()=>{try{await navigator.clipboard.writeText(t);toast('Pauta copiada')}catch(e){$('#pautaTxt').select();toast('Selecionei o texto: use Ctrl+C')}};
  $('#pautaBaixar').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/markdown'}));a.download='pauta-decreto-13201-governanca-de-dados.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}}
document.body.append(d13Dlg,pautaDlg);
const d13Btn=document.createElement('button');d13Btn.className='pbtn';d13Btn.type='button';d13Btn.id='d13Btn';d13Btn.textContent='Decreto 13.201';d13Btn.title='Referência rápida do Decreto 13.201/2026 (governança de dados)';
$('#impBtn').parentNode.insertBefore(d13Btn,$('#impBtn'));
const abreRef=()=>{d13Dlg.innerHTML=d13RefHtml();if(!d13Dlg.open)d13Dlg.showModal()};
d13Btn.onclick=abreRef;
document.addEventListener('click',e=>{const t=e.target.closest('[data-d13]');if(!t)return;e.preventDefault();if(t.dataset.d13==='ref')abreRef();else{if(d13Dlg.open)d13Dlg.close();abrePauta()}});
