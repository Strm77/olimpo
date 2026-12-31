# Classes RPG 16-bit — V1 (Olimpo / Metas 2027)

Pacote gerado pelo Gogh e enviado por Brunno em 2026-12-31.

- 10 classes: Guerreiro, Mago, Assassino, Necromante, Paladino, Druida, Arqueiro, Samurai, Monge, Cavaleiro Negro.
- 4 estágios por classe: níveis 1, 5, 10 e 20 (título e raridade em `classes.json`).
- `sprites/`: personagem completo por estágio (128x128, âncora dos pés x=65 y=118).
- `itens/`: peças separadas por slot (cabeca, ombros, traje, capa, pes, arma, secundaria), já alinhadas na mesma grade — dá para montar/desmontar o personagem por item desbloqueado.
- `mascotes/`: 1 mascote por classe.
- `sprites-8x/`: versões ampliadas 8x para exibição grande sem borrar (usar image-rendering: pixelated).
- `psd/`: arquivos editáveis por classe (fonte, não precisam ir para produção).
- `painel_universo-classes-v1.png`: painel geral de referência.

Uso pretendido no Olimpo: jornada de XP das Metas 2027. Brunno escolhe a classe no nível 5 (pode trocar depois); personagem evolui de visual nos níveis 1/5/10/20 e ganha itens/equipamentos e mascote conforme sobe.
