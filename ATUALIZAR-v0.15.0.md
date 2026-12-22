# Atualização para v0.15.0 — Etapa 8: Hylex Maps 3D

1. Faça backup normal do projeto e do D1 antes de substituir arquivos.
2. Atualize os arquivos do projeto usando o conteúdo completo deste pacote. Preserve `wrangler.toml`, `database_id`, secrets, bindings e configurações próprias do ambiente.
3. **Não há migration nova nesta versão.** Não reaplique migrations antigas.
4. Publique o Worker/Pages conforme seu fluxo habitual.
5. Abra um mundo com raster físico gerado e selecione **Globo 3D**. Gire o planeta, aproxime e afaste; observe a malha de relevo, a mudança de detalhe e a permanência das camadas.
6. Teste também um mundo antigo sem raster físico compatível para conferir o fallback procedural.

## Compatibilidade
- Nenhum mundo é regenerado ou alterado no D1.
- A renderização reutiliza `physical.elevation` dos dados do mapa quando disponível.
- Sem raster compatível, o globo calcula uma superfície de relevo visual determinística a partir da semente do mundo.
- Não há alteração de API, permissões ou esquema de banco nesta etapa.

## Observações
A malha é construída no navegador e seu nível de detalhe varia com o zoom. O teste automatizado de JavaScript valida sintaxe e integrações existentes; a inspeção visual final deve ser feita no navegador conectado ao ambiente publicado, em desktop e dispositivo móvel.
