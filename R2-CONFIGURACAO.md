# R2 — bucket `hylex`

O nome do bucket criado pelo Mestre é `hylex`.

O endereço informado pelo Mestre é o endpoint compatível com S3 do R2. Ele identifica o serviço/bucket para clientes S3, mas **não é um endereço público para inserir nas imagens do site** e não precisa ser usado pelo frontend.

O Hylex Verse acessa o bucket pelo binding nativo do Cloudflare Worker:
- Nome do binding: `MEDIA`
- Nome do bucket: `hylex`

O bucket pode permanecer privado. O Worker utiliza o binding `env.MEDIA` para gravar e ler os objetos e entrega imagens por uma rota autenticada, respeitando a privacidade dos perfis.

## Trecho a adicionar ao `wrangler.toml`

Não substitua o arquivo atual. Preserve o nome do Worker e o `database_id` real do D1. Apenas acrescente ao final:

```toml
[[r2_buckets]]
binding = "MEDIA"
bucket_name = "hylex"
```

Depois faça Commit changes no GitHub e aguarde o Workers Build.

## Alternativa pelo painel Cloudflare

Se configurar o binding no painel:
1. Abra Workers & Pages.
2. Selecione `hylex`.
3. Abra Settings → Bindings.
4. Adicione um R2 bucket.
5. Variable name: `MEDIA`.
6. Bucket: `hylex`.

Como o projeto publica pelo GitHub/Workers Builds com `wrangler.toml`, mantenha também o bloco de binding no arquivo versionado para que futuras publicações continuem incluindo o vínculo.

Não coloque credenciais S3, Access Key, Secret Access Key ou o endpoint completo no frontend, em HTML, JavaScript público ou variáveis não secretas. O binding Worker → R2 não precisa dessas chaves.
