# Regras de negócio

Base: pesquisa "Análise Digital de Editais" (dez/2026) e Lei nº 14.133/2021. Os limites legais citados devem ser
conferidos no texto oficial e no edital concreto; o sistema não substitui análise jurídica.

## 1. Ficha bate-pronto (aba 1)

As 15 informações de primeira tela. Na interface: 9 e 10 ficam no cartão de detalhe e no bloco de recomendação, 15 no bloco de riscos; as demais na grade numerada.

| # | Informação | Origem |
|---|---|---|
| 1 | Órgão e objeto em uma frase | agente (`resumo.orgao`, `resumo.objeto`) |
| 2 | Modalidade e número | agente |
| 3 | Valor estimado | agente |
| 4 | Data e hora da sessão + dias restantes | agente + cálculo |
| 5 | Prazo fatal mais próximo | **regra** (`prazoFatal`) |
| 6 | Critério de julgamento e modo de disputa | agente |
| 7 | Plataforma | agente |
| 8 | Local de entrega/execução e prazo | agente |
| 9 | Score de aderência (0–100) | agente (notas) + **regra** (pesos) |
| 10 | Recomendação | **regra** |
| 11 | Habilitação: quantos itens pendentes | **regra** sobre status efetivo |
| 12 | Atestado técnico exigido | agente |
| 13 | Garantia | agente |
| 14 | ME/EPP | agente |
| 15 | Top 3 riscos | agente |

## 2. Score de decisão

`score = Σ peso × nota / 100`, notas de 0 a 100 dadas pelo agente com justificativa.

| Dimensão | Peso |
|---|---|
| Aderência do objeto | 25 |
| Habilitação atendida | 25 |
| Viabilidade financeira / margem | 20 |
| Prazos factíveis | 10 |
| Riscos contratuais | 10 |
| Competitividade / preço de referência | 10 |

Recomendação: **≥ 75 participar** · **50 a 74 participar com condições** · **< 50 descartar** (com motivo registrado).
Sem perfil da empresa, o agente avalia de forma genérica e marca "verificar" o que depende da empresa.

## 3. Prazos (calculados por regra)

- Dia útil: segunda a sexta, exceto feriados nacionais fixos (01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11, 25/12)
  e móveis a partir da Páscoa: Carnaval (segunda e terça), Sexta-feira Santa, Corpus Christi.
- **Impugnação e esclarecimento (art. 164):** até 3 dias úteis antes da sessão. Ex.: sessão terça 12/01/2027 → 07/01/2027.
- **Recurso (art. 165):** intenção imediata; razões em 3 dias úteis (prazo relativo, sem data até a ata).
- **Prazo fatal:** o próximo prazo datado e futuro que não seja a própria sessão (pode ser visita técnica, impugnação etc.).
- Feriados estaduais/municipais: passar em `extras` (AAAA-MM-DD). A interface avisa para conferir.

## 4. Status por campo

| Status | Quando |
|---|---|
| Conforme (`ok`) | o perfil atende ou é exigência usual |
| Atenção (`atencao`) | restritiva, no limite legal ou fora do rol dos arts. 62 a 70 |
| Impeditivo (`impeditivo`) | o perfil claramente não atende, ou é ilegal |
| Verificar (`verificar`) | depende de documento da empresa |
| Não se aplica (`na`) | — |

O analista pode mudar qualquer status (clique na interface → `marks`). A marcação manual prevalece sobre a do agente.

## 5. Habilitação — 4 frentes

| Frente | Artigo | Pergunta |
|---|---|---|
| Jurídica | 66 | Minha empresa existe e pode assinar por este objeto? |
| Fiscal, social e trabalhista | 68 | Minhas certidões estão válidas na data da sessão? |
| Econômico-financeira | 69 | Meus números passam nos índices exigidos? (PL/capital ≤ 10% do estimado) |
| Técnica | 67 | Tenho atestado e equipe? (parcelas ≥ 4% do valor; quantitativos ≤ 50%) |

## 6. Sinais de alerta que o agente procura

Atestados desproporcionais ou acima dos limites · documentos fora dos arts. 66 a 69 · garantia acima do teto
(5%, até 10% em grande vulto, art. 99) · capital/PL acima de 10% · marca sem justificativa · visita técnica obrigatória
injustificada · lote único restritivo · ausência de benefício ME/EPP · índices contábeis não usuais · faturamento mínimo ·
contradições entre edital, TR e minuta · prazos inexequíveis · multas sem teto ou desproporcionais.

## 7. Abas

| Aba | Conteúdo | Fonte dos dados |
|---|---|---|
| Bate-pronto | recomendação, score, ficha, top 3 riscos, decisão | A + regras |
| Prazos | linha do tempo (datados + regra) e prazos relativos | A + `prazos.ts` |
| Habilitação | 4 frentes com status clicável | B |
| Objeto e itens | resumo e tabela de itens/lotes | C |
| Proposta e valores | proposta e julgamento; valores e pagamento | C |
| Contrato e garantias | contrato e execução; garantias; sanções | C |
| Riscos e impugnação | riscos, pontos impugnáveis, esclarecimentos sugeridos | A + C |
| Checklist | documentos a enviar, por frente, com progresso | B |
| Registro | decisão, anotações, log de atividades, arquivos | usuário |

## 8. CRUD

- **Criar:** envio de 1 a 10 PDFs + nome + perfil.
- **Ler:** lista com filtros (busca, decisão, abas Todas/Sem decisão/Decididas), ordenação (sessão mais próxima, recentes, score, nome).
- **Atualizar:** nome e anotações; status por campo; checklist; decisão (e limpar decisão); refazer análise.
- **Excluir:** individual ou em lote, sempre com confirmação listando os itens. Remove análise, páginas, conversa e PDFs. Não há lixeira.
- Toda ação relevante gera uma entrada no `log` (data/hora + descrição).
