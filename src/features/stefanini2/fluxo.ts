/**
 * Stefanini 2 · Fluxo comercial V1
 * 9 blocos em 3 fases. Cada bloco diz quais informações precisam estar ali (campos),
 * quais documentos/vínculos e qual é a pergunta para avançar para o próximo bloco.
 * Os mesmos campos alimentam o mapa do fluxo e os formulários do CRM.
 */

export type Sector = "publico" | "privado";
export const SECTOR: Record<Sector, { label: string; chip: string; ring: string; dot: string }> = {
  publico: { label: "Público", chip: "bg-sky-100 text-sky-800", ring: "ring-sky-400", dot: "bg-sky-500" },
  privado: { label: "Privado", chip: "bg-amber-100 text-amber-800", ring: "ring-amber-400", dot: "bg-amber-500" },
};

export type FieldKind = "text" | "area" | "select" | "money" | "date" | "percent" | "check" | "contact";
export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  /** campo exclusivo de cliente público ou privado */
  only?: Sector;
  required?: boolean;
  options?: string[];
  hint?: string;
}

/** a quem o bloco pertence no CRM */
export type Owner = "cliente" | "projeto" | "oportunidade";
export type BlockNo = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface Block {
  n: BlockNo;
  title: string;
  owner: Owner;
  what: string;
  fields: FieldDef[];
  /** vínculos com outros registros (contatos, projetos, contratações…) */
  links: string[];
  docs: { label: string; only?: Sector }[];
  question: string;
}

export interface Phase {
  n: 1 | 2 | 3;
  title: string;
  sub: string;
  blocks: BlockNo[];
}

export const PHASES: Phase[] = [
  { n: 1, title: "Conhecer a conta", sub: "Quem é o cliente, o que já comprou e quem decide", blocks: [1, 2, 3] },
  { n: 2, title: "Demanda e qualificação", sub: "Qual é o projeto e se ele vira oportunidade", blocks: [4, 5, 6] },
  { n: 3, title: "Venda e entrega", sub: "Proposta, disputa, decisão e passagem para execução", blocks: [7, 8, 9] },
];

export const BLOCKS: Block[] = [
  {
    n: 1,
    title: "Cliente",
    owner: "cliente",
    what: "Start zero. Quem é o cliente, o que faz, se é público ou privado e o que é relevante saber.",
    fields: [
      { key: "faz", label: "O que o cliente faz", kind: "area", required: true, hint: "Missão, serviços, público atendido" },
      { key: "segmento", label: "Segmento / área de atuação", kind: "text", required: true },
      { key: "esfera", label: "Esfera", kind: "select", only: "publico", required: true, options: ["Federal", "Estadual", "Distrital", "Municipal"] },
      { key: "natureza", label: "Natureza jurídica", kind: "select", only: "publico", options: ["Administração direta", "Autarquia", "Fundação", "Empresa pública", "Sociedade de economia mista"] },
      { key: "vinculo", label: "Órgão superior / vinculação", kind: "text", only: "publico", hint: "Ex.: Ministério da Fazenda" },
      { key: "uasg", label: "UASG / código do órgão", kind: "text", only: "publico" },
      { key: "porte", label: "Porte", kind: "select", only: "privado", required: true, options: ["Pequena", "Média", "Grande", "Multinacional"] },
      { key: "faturamento", label: "Faturamento anual", kind: "money", only: "privado" },
      { key: "grupo", label: "Grupo econômico / controladores", kind: "text", only: "privado" },
      { key: "cnpj", label: "CNPJ", kind: "text" },
      { key: "site", label: "Site / portal", kind: "text" },
      { key: "relevante", label: "Informações relevantes do cliente", kind: "area", hint: "Momento, notícias, mudanças de gestão, prioridades" },
    ],
    links: ["Contratações antigas (bloco 2)", "PDTI (bloco 2, público)", "Contatos e organograma (bloco 3)"],
    docs: [
      { label: "Lei / decreto de criação e regimento interno", only: "publico" },
      { label: "Estatuto ou contrato social", only: "privado" },
      { label: "Relatório anual / de gestão" },
    ],
    question: "Sabemos quem é o cliente, o que ele faz e se é público ou privado?",
  },
  {
    n: 2,
    title: "Inteligência",
    owner: "cliente",
    what: "Contratações antigas e PDTI: análise do histórico do cliente para achar onde há espaço para nós.",
    fields: [
      { key: "pdtiVigencia", label: "PDTI: vigência", kind: "text", only: "publico", required: true, hint: "Ex.: 2024–2027" },
      { key: "pdtiLink", label: "PDTI: link do documento", kind: "text", only: "publico" },
      { key: "pdtiIniciativas", label: "PDTI: necessidades e iniciativas que nos interessam", kind: "area", only: "publico" },
      { key: "pca", label: "PCA: itens previstos para o ano", kind: "area", only: "publico", hint: "Plano de Contratações Anual" },
      { key: "orcamentoTi", label: "Orçamento de TI (estimado)", kind: "money" },
      { key: "fornecedores", label: "Fornecedores atuais", kind: "text" },
      { key: "estrategia", label: "Planejamento estratégico / prioridades da empresa", kind: "area", only: "privado" },
      { key: "historico", label: "Análise do histórico", kind: "area", required: true, hint: "O que compram, de quem, quanto, com que frequência, como renovam" },
      { key: "sinais", label: "Sinais de oportunidade", kind: "area", required: true, hint: "Contratos vencendo, dores, iniciativas sem fornecedor" },
    ],
    links: ["Contratações antigas (lista: objeto, fornecedor, valor, ano, vigência)"],
    docs: [
      { label: "PDTI", only: "publico" },
      { label: "PCA", only: "publico" },
      { label: "Contratos e atas (PNCP, Portal da Transparência, Compras.gov)", only: "publico" },
      { label: "Relatórios, notícias e balanços", only: "privado" },
    ],
    question: "Entendemos o histórico de compras e onde há espaço para nós?",
  },
  {
    n: 3,
    title: "Contatos & Organograma",
    owner: "cliente",
    what: "Quem trabalha no cliente, o cargo de cada um, o papel na decisão e como se organizam.",
    fields: [
      { key: "organogramaLink", label: "Organograma: link ou arquivo", kind: "text" },
      { key: "organograma", label: "Como a área de TI se organiza", kind: "area", hint: "Diretorias, coordenações, quem responde a quem" },
      { key: "comite", label: "Comitê de governança de TI / quem aprova o PDTI", kind: "text", only: "publico" },
      { key: "compras", label: "Área de compras / pregoeiro", kind: "text", only: "publico" },
      { key: "suprimentos", label: "Compras / suprimentos e alçadas de aprovação", kind: "text", only: "privado" },
    ],
    links: ["Contatos: nome, cargo, área, papel na decisão, a quem responde", "Pelo menos um decisor identificado"],
    docs: [{ label: "Organograma oficial", only: "publico" }, { label: "Organograma / LinkedIn da empresa", only: "privado" }],
    question: "Sabemos quem decide, quem influencia e como chegar até eles?",
  },
  {
    n: 4,
    title: "Projeto",
    owner: "projeto",
    what: "O que é o projeto, as informações técnicas e as informações padrão (prazo, orçamento, origem).",
    fields: [
      { key: "oQue", label: "O que é o projeto", kind: "area", required: true },
      { key: "area", label: "Área demandante", kind: "text" },
      { key: "sponsor", label: "Patrocinador (contato)", kind: "contact" },
      { key: "origem", label: "Origem da demanda", kind: "select", options: ["PDTI / PCA", "Demanda espontânea do cliente", "Proposta nossa", "Renovação / contrato vencendo", "Indicação"] },
      { key: "pdtiRef", label: "Iniciativa do PDTI / item do PCA", kind: "text", only: "publico" },
      { key: "centroCusto", label: "Centro de custo / área orçamentária", kind: "text", only: "privado" },
      { key: "escopo", label: "Escopo técnico", kind: "area", required: true },
      { key: "stack", label: "Tecnologias / stack", kind: "text" },
      { key: "integracoes", label: "Integrações e ambientes", kind: "text" },
      { key: "volumetria", label: "Volumetria / tamanho (usuários, horas, UST, licenças)", kind: "text" },
      { key: "prazo", label: "Prazo desejado", kind: "text", required: true },
      { key: "orcamento", label: "Orçamento estimado", kind: "money", required: true },
    ],
    links: ["Cliente", "Patrocinador e pessoas envolvidas (contatos)"],
    docs: [{ label: "ETP e Termo de Referência", only: "publico" }, { label: "Briefing / RFI", only: "privado" }, { label: "Desenho de arquitetura" }],
    question: "O projeto está claro: o que é, escopo técnico, prazo e orçamento?",
  },
  {
    n: 5,
    title: "Qualificação",
    owner: "projeto",
    what: "Gateway de decisão: o projeto vira oportunidade ou não? Responda aos critérios e decida.",
    fields: [
      { key: "q_verba", label: "Existe verba / orçamento", kind: "check" },
      { key: "q_decisor", label: "Decisor identificado e acessível", kind: "check" },
      { key: "q_dor", label: "A necessidade é real e urgente", kind: "check" },
      { key: "q_janela", label: "Há janela de compra (prazo conhecido)", kind: "check" },
      { key: "q_fit", label: "Temos capacidade técnica e atestados", kind: "check" },
      { key: "q_pca", label: "Previsto no PCA / PDTI", kind: "check", only: "publico" },
      { key: "q_modalidade", label: "Modalidade viável (pregão, dispensa, ata)", kind: "check", only: "publico" },
      { key: "q_processo", label: "Processo de compras do cliente conhecido", kind: "check", only: "privado" },
      { key: "q_obs", label: "Observações da qualificação", kind: "area" },
    ],
    links: ["Projeto (bloco 4)", "Gera a oportunidade (bloco 6) se a resposta for sim"],
    docs: [],
    question: "Este projeto vira oportunidade? (Se não, o motivo é obrigatório.)",
  },
  {
    n: 6,
    title: "Oportunidade",
    owner: "oportunidade",
    what: "Vinculada ao projeto, mas nem todo projeto vira oportunidade e nem toda oportunidade nasce de um projeto: pode nascer direto do cliente.",
    fields: [
      { key: "valor", label: "Valor estimado", kind: "money", required: true },
      { key: "fechamentoPrevisto", label: "Fechamento previsto", kind: "date", required: true },
      { key: "probabilidade", label: "Probabilidade", kind: "percent" },
      { key: "concorrentes", label: "Concorrentes", kind: "text" },
      { key: "proximoPasso", label: "Próximo passo", kind: "text", required: true },
    ],
    links: ["Cliente (sempre)", "Projeto (quando nasce de um)", "Contatos envolvidos"],
    docs: [],
    question: "Há demanda qualificada, valor e data para montar a proposta?",
  },
  {
    n: 7,
    title: "Proposta & Disputa",
    owner: "oportunidade",
    what: "Proposta, precificação e a disputa (licitação no público, concorrência no privado).",
    fields: [
      { key: "modalidade", label: "Modalidade", kind: "select", only: "publico", required: true, options: ["Pregão eletrônico", "Concorrência", "Dispensa eletrônica", "Inexigibilidade", "Adesão a ata (carona)"] },
      { key: "edital", label: "Nº do edital / processo", kind: "text", only: "publico" },
      { key: "sessao", label: "Data da sessão", kind: "date", only: "publico", required: true },
      { key: "portal", label: "Portal (Compras.gov, BLL, Licitações-e…)", kind: "text", only: "publico" },
      { key: "formato", label: "Formato", kind: "select", only: "privado", required: true, options: ["RFP / concorrência", "Cotação", "Negociação direta"] },
      { key: "entrega", label: "Prazo de entrega da proposta", kind: "date", only: "privado", required: true },
      { key: "custo", label: "Custo estimado", kind: "money" },
      { key: "margem", label: "Margem", kind: "percent" },
      { key: "preco", label: "Preço proposto", kind: "money", required: true },
      { key: "estrategia", label: "Estratégia de disputa / negociação", kind: "area" },
    ],
    links: ["Oportunidade (bloco 6)", "Leitura do edital (robô de editais)"],
    docs: [
      { label: "Proposta técnica e comercial" },
      { label: "Planilha de precificação" },
      { label: "Atestados de capacidade técnica e certidões", only: "publico" },
      { label: "Edital, TR e anexos", only: "publico" },
      { label: "RFP e NDA", only: "privado" },
    ],
    question: "A proposta foi entregue e a disputa aconteceu?",
  },
  {
    n: 8,
    title: "Fechamento",
    owner: "oportunidade",
    what: "Decisão final. Todo final tem motivo obrigatório: ganha, perdida, adiada/sem verba ou cancelada.",
    fields: [
      { key: "dataDecisao", label: "Data da decisão", kind: "date" },
      { key: "valorFinal", label: "Valor final", kind: "money" },
      { key: "vencedor", label: "Quem venceu (se não fomos nós)", kind: "text" },
      { key: "homologacao", label: "Recursos / homologação / adjudicação", kind: "text", only: "publico" },
      { key: "aprovacao", label: "Aprovação da diretoria / jurídico do cliente", kind: "text", only: "privado" },
    ],
    links: ["Oportunidade", "Resultado + motivo (obrigatório)"],
    docs: [{ label: "Ata da sessão e resultado", only: "publico" }, { label: "Carta de aceite / e-mail de aprovação", only: "privado" }],
    question: "Qual foi a decisão final? (Ganha segue para contrato.)",
  },
  {
    n: 9,
    title: "Contrato & Handover",
    owner: "oportunidade",
    what: "Contrato assinado e passagem para a equipe de execução.",
    fields: [
      { key: "contrato", label: "Nº do contrato / pedido", kind: "text", required: true },
      { key: "assinatura", label: "Data da assinatura", kind: "date", required: true },
      { key: "vigencia", label: "Vigência", kind: "text" },
      { key: "valorContrato", label: "Valor contratado", kind: "money" },
      { key: "dou", label: "Publicação do extrato (DOU / diário oficial)", kind: "text", only: "publico" },
      { key: "gestor", label: "Gestor e fiscal do contrato", kind: "text", only: "publico" },
      { key: "po", label: "PO / pedido de compra", kind: "text", only: "privado" },
      { key: "responsavel", label: "Responsável pela execução (nosso)", kind: "text", required: true },
      { key: "kickoff", label: "Data do kickoff", kind: "date" },
      { key: "handover", label: "Handover: escopo, SLAs, contatos, riscos e combinados", kind: "area", required: true },
    ],
    links: ["Oportunidade ganha", "Projeto", "Contatos do cliente"],
    docs: [{ label: "Contrato assinado" }, { label: "Ordem de serviço / de início", only: "publico" }, { label: "Termo de handover" }],
    question: "O time de execução recebeu tudo e o kickoff aconteceu?",
  },
];

export const blockOf = (n: BlockNo) => BLOCKS[n - 1];
export const phaseOf = (n: BlockNo) => PHASES.find((p) => p.blocks.includes(n))!;

/** finais possíveis, sempre com motivo obrigatório */
export type Final = "ganha" | "perdida" | "adiada" | "cancelada";
export const FINALS: Record<Final, { label: string; cls: string; reasons: string[] }> = {
  ganha: { label: "Ganha (fechada)", cls: "bg-emerald-100 text-emerald-800", reasons: ["Melhor preço", "Melhor solução técnica", "Relacionamento", "Único habilitado", "Renovação"] },
  perdida: { label: "Perdida", cls: "bg-rose-100 text-rose-800", reasons: ["Preço", "Inabilitação", "Solução técnica", "Concorrente incumbente", "Prazo perdido"] },
  adiada: { label: "Adiada / sem verba", cls: "bg-neutral-200 text-neutral-700", reasons: ["Sem orçamento", "Contingenciamento", "Mudança de prioridade", "Troca de gestão"] },
  cancelada: { label: "Cancelada", cls: "bg-neutral-800 text-white", reasons: ["Licitação revogada / anulada", "Cliente desistiu", "Desistimos (não vale a pena)"] },
};

/** papel do contato na decisão */
export const ROLES = ["Decisor", "Patrocinador", "Influenciador", "Técnico", "Compras", "Usuário", "Bloqueador"] as const;
export type Role = (typeof ROLES)[number];

/** campos que aparecem para o tipo de cliente */
export const visibleFields = (b: Block, sector: Sector) => b.fields.filter((f) => !f.only || f.only === sector);
