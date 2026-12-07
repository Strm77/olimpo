# Diário de bordo e Máquina do Tempo

## Diário de bordo

Menu **Diário** (ícone de livro com cadeado). Registros de **dia**, **semana** ou **mês**, com título, humor e texto livre, e uma **linha do tempo** com filtro e busca.

### Como ele é protegido

- O diário tem uma **senha própria**, diferente da senha de login.
- Tudo é **criptografado no aparelho** antes de ser gravado (`src/lib/cofre.ts`):
  - **Chave:** AES-256-GCM, derivada da senha com PBKDF2-SHA-256 (600 mil rodadas e sal aleatório).
  - **O que sai do aparelho:** só o texto cifrado vai para o Supabase (gavetas `diario:entradas`, `diario:cofre` e `diario:rascunho`) ou para o navegador, na conta de teste.
  - **Quem consegue ler:** sem a senha, nem o servidor nem quem tiver acesso ao banco consegue ler.
- **Rascunho:** fica guardado criptografado enquanto se escreve, e volta ao reabrir.
- **Tranca sozinho:** ao sair do menu, depois de 5 minutos sem uso ou com o app 1 minuto em segundo plano. Também dá para trancar no botão **Trancar**.
- **Trocar senha:** o botão **Senha** cifra tudo de novo com a senha nova.
- **Não existe recuperação.** Se a senha for esquecida, o único caminho é **Esqueci a senha → apagar o diário** (é preciso digitar APAGAR).

## Máquina do Tempo

Aba dentro do Diário. Você escreve uma carta para o seu eu do futuro e escolhe o dia em que ela abre (de amanhã até 50 anos).
Depois de **lacrada**, a carta não pode ser lida nem editada até a data. Ela pode apenas ser apagada. No dia, ela aparece em **Chegaram** e, se você marcou essa opção, chega por **e-mail**.

### Por que a trava fica no servidor

Se a data fosse conferida pelo celular, bastaria adiantar o relógio para ler a carta. Por isso, na conta com e-mail:

- **Tabela:** a carta fica na tabela `olimpo_cartas`, que **ninguém lê diretamente** (RLS ligada e sem políticas de leitura).
- **Funções:** o app só usa as funções `olimpo_carta_lacrar`, `olimpo_cartas_listar`, `olimpo_carta_abrir` e `olimpo_carta_apagar`. A listagem devolve o texto **somente quando o relógio do servidor passa da data**.
- **Destino do e-mail:** sempre o e-mail da própria conta, nunca outro endereço. Isso evita o uso do app para mandar spam.
- **Diferença em relação ao diário:** o texto da carta **não** é criptografado de ponta a ponta, porque o servidor precisa dele para mandar o e-mail no dia. Ele fica protegido pela trava do banco.

Na **conta de teste** (sem servidor), a carta fica só no aparelho, criptografada com a chave do diário. A data é conferida pelo relógio do aparelho e não há e-mail. O app avisa isso na tela.

## Ativar no Supabase (uma vez)

1. **Tabela e funções:** rode `supabase/maquina_do_tempo.sql` no SQL Editor do projeto. Até isso ser feito, a aba mostra "A Máquina do Tempo ainda não foi ativada no servidor".
2. **E-mail:** crie uma conta no [Resend](https://resend.com) e verifique um domínio para o remetente.
3. **Segredos da função:** em Edge Functions → Secrets, cadastre:
   - `RESEND_API_KEY`: a chave da API do Resend.
   - `CARTAS_REMETENTE`: o remetente, por exemplo `Olimpo <cartas@seudominio.com>`.
   - `CRON_SECRET`: um texto aleatório longo.
   - `APP_URL`: o endereço do site. É opcional e serve para o botão "Abrir no Olimpo" do e-mail.
4. **Publicar a função:**
   ```bash
   supabase functions deploy maquina-do-tempo --no-verify-jwt
   ```
5. **Agendamento:** ative as extensões `pg_cron` e `pg_net` e rode o bloco comentado no fim de `supabase/maquina_do_tempo.sql`, trocando `<PROJETO>` e `<SEGREDO>`. A função roda de hora em hora, então a carta chega por e-mail até 1 hora depois da meia-noite do dia escolhido.

### Envio

- Cada carta é reservada antes do envio, então nunca sai duas vezes.
- Se o Resend falhar, a carta volta para a fila e é tentada de novo na hora seguinte.
