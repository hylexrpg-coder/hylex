# Instalação pelo GitHub e Cloudflare (sem CMD)

Este projeto pode ser publicado inteiramente pelos sites do GitHub e Cloudflare. Não abra CMD, PowerShell ou terminal.

1. Extraia o ZIP pelo Explorador de Arquivos do computador.
2. No GitHub, crie um repositório privado `hylex-verse` e use **Add file → Upload files** para enviar o conteúdo extraído da pasta do projeto (não envie o ZIP fechado).
3. No Cloudflare Dashboard, abra **D1 → Create database**, crie `hylex-verse` e copie o Database ID.
4. No D1 Console, copie o conteúdo de `migrations/0001_initial.sql` pelo botão **Raw** do GitHub, cole no Console e execute. Faça isso apenas uma vez no banco novo.
5. No GitHub, edite `wrangler.toml`: troque `REPLACE_WITH_YOUR_D1_DATABASE_ID` pelo ID real e substitua `ACADEMY_URL` pelo link real da Academia. Faça commit.
6. No Cloudflare, abra **Workers & Pages → Create application**, conecte o repositório GitHub `hylex-verse`, branch `main`, raiz `/`, Build command vazio e Deploy command `npx wrangler deploy`. Clique em **Save and Deploy**.
7. Depois do primeiro deploy, no Worker abra **Settings → Variables and Secrets → Add → Secret** e crie `BOOTSTRAP_SECRET` e `CONTACT_ENCRYPTION_KEY`, ambos com valores aleatórios diferentes de pelo menos 32 caracteres. Guarde-os; não os publique no GitHub.
8. Salve/implante as alterações solicitadas pelo painel Cloudflare e abra a URL `workers.dev` do Worker. Use `BOOTSTRAP_SECRET` na tela inicial para criar a conta Mestre.

O `README.md` contém instruções completas, detalhes do banco e notas de segurança.
