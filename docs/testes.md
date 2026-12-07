# Testes

Os testes usam Playwright e rodam no Chromium contra o build (`dist/`). Não precisam de servidor.

```bash
npm run test:e2e          # build + todos os testes
npx playwright test e2e/shark   # só um arquivo (precisa de um build já feito)
```

| Arquivo | Projeto | O que confere |
|---|---|---|
| `login.spec.ts` | desktop | Senha errada, login de demonstração, botão Sair e o próprio `artifact.html` |
| `atividades.spec.ts` | desktop | Atividades da Stefanini: criada na aba aparece no cliente, no Início, no painel e na Home; concluir registra no Histórico e reabrir tira; status continua após atualizar |
| `dados.spec.ts` | desktop | Começa sem dados de exemplo, grava tarefas/receitas/artes ao atualizar, Apagar tudo com confirmação |
| `nuvem.spec.ts` | desktop | Login no Supabase (simulado em `fake-supabase.ts`): dois computadores com os mesmos dados, senha errada, sair, criar perfil, sem internet, troca de senha, F5 logo após mudar |
| `sincronia.spec.ts` | desktop | Duas sessões abertas: uma vê o cliente criado pela outra sem recarregar; com conflito forçado, os dois clientes ficam no servidor |
| `sessao.spec.ts` | desktop | Continua logado ao atualizar, Sair encerra a sessão, perfil criado e Lock ficam gravados |
| `telas.spec.ts` | desktop | Cada menu e cada aba carregam sem erro de JavaScript, e o Meu perfil abre |
| `botoes.spec.ts` | desktop | Clica em todos os controles de cada tela, fecha diálogos e pop-ups, e exige zero erros |
| `celular.spec.ts` | celular (Pixel 7) e iphone | Sem rolagem lateral em nenhuma tela, e setas no quadro do Shark |
| `iphone.spec.ts` | iphone (17 Pro Max, 440×956) | Barra de abas, cabeçalho fixo e volta ao topo, campos com 16 px, teclado esconde a barra, gaveta, áreas seguras simuladas e modo paisagem |
| `diario.spec.ts` | desktop | Diário guarda só texto cifrado, senha errada não abre, sair do menu tranca; carta lacrada só abre depois da data (relógio simulado) |
| `pwa.spec.ts` | pwa (via `vite preview`) | Manifest e ícones, metas do iPhone e telas de abertura, Service Worker, abrir sem internet, cache sem dados do servidor e artifact sem PWA |
| `integracoes.spec.ts` | desktop | Shark (arrastar, Atividades, pilotos, pagamento → Cofrinho, banner), Home → cliente e modo Lock |
| `orbital.spec.ts` | desktop | PDF lido com páginas, regras enviadas ao Claude (simulado), Markdown seguro, PNCP e funcionamento sem Claude |

## Observações

- O Supabase é **simulado** (`e2e/fake-supabase.ts` responde às mesmas rotas do servidor real), então os testes não tocam no banco de verdade.
- O Claude é **simulado** nos testes: `window.claude` é injetado com `addInitScript`. Nada é enviado de verdade.
- Os testes de celular usam `dist/index.html`, que tem a meta de viewport. O `artifact.html` não tem essa meta, porque o claude.ai a fornece.
- O projeto `pwa` sobe o `vite preview` sozinho (em `http://localhost:4173`), porque o Service Worker não funciona em `file://`.
- O Chromium não tem as áreas seguras do iPhone: o teste injeta os valores reais (62 px no topo, 34 px embaixo e 62 px nas laterais deitado) nas variáveis `--safe-*`.
- Quando um teste falha, a captura de tela fica em `test-results/`. No CI, o relatório HTML vira um artefato do workflow.
