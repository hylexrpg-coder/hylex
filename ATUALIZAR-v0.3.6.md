# Atualização Hylex Verse v0.3.6 — Fase 1: organização da plataforma

## O que mudou
- Barra lateral organizada por finalidade e modalidade.
- RPG de Fichas separado de RPG de Cards.
- Fichas de habilidades agrupadas em área própria dentro do RPG de Cards.
- Mundo e Mapas aparece nos dois modos e não troca automaticamente a modalidade ativa.
- Administração separada da Comunidade e das Preferências; Cargos e permissões e Auditoria continuam disponíveis somente para Mestre conforme as regras atuais.
- Tela inicial reorganizada em áreas de entrada.
- Atalhos duplicados removidos da barra lateral para reduzir poluição visual.

## Arquivos atualizados
- `public/app.js`
- `public/styles.css`
- `public/index.html`
- `README.md`
- `CHANGELOG.md`

## Implantação
1. Faça backup da versão atualmente publicada.
2. Atualize os arquivos do projeto pelos arquivos desta versão, mantendo o `wrangler.toml`, `database_id`, bindings, secrets e configurações existentes da sua conta.
3. Publique o Worker/Assets pelo mesmo fluxo que já utiliza no projeto.
4. Atualize o site no navegador. Se os arquivos antigos continuarem aparecendo, faça uma atualização forçada para recarregar os assets com o identificador `v0.3.6`.

## Banco de dados
Esta versão altera somente a interface e a organização da navegação. **Não execute SQL e não aplique migration D1 nesta atualização.**

## Preservação
Nenhuma rota de API, tabela, migration, regra de autorização ou fluxo de negócio foi removido ou renomeado. A navegação continua usando os identificadores de página já existentes.
