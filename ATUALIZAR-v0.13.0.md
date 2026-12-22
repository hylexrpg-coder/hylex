# Atualização — Hylex Verse RPG Manager v0.13.0

1. Faça backup do D1 e dos arquivos atuais.
2. Substitua os arquivos do projeto pelos arquivos desta versão, preservando variáveis, bindings e configurações específicas do ambiente.
3. Aplique as migrations pendentes em ordem. Para esta versão, execute `0026_world_cultural_regions.sql` depois da `0025_world_population_distribution.sql`.
4. Publique o Worker e os assets pelo fluxo habitual do projeto.
5. Abra um mapa existente e confirme que os dados anteriores continuam presentes. Mundos existentes não são regenerados.
6. Para conferir a camada cultural, abra um mundo recém-gerado ou cadastre uma área cultural pelo painel de Mestre. Teste visibilidade pública, hinted, hidden e secret com uma conta de jogador.

A migration cria apenas uma nova tabela e índices; não modifica linhas anteriores. Não execute migrations antigas novamente se já constarem como aplicadas.
