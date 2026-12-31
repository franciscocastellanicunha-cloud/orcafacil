# OrçaSempre

App de orçamentos para eletricistas. Stack: Next.js 16 + Supabase + Vercel.

## O que já existe

| Tela | Endereço |
|---|---|
| Login (e-mail/senha e Google) | `/login` |
| Cadastro (nome, telefone, empresa, e-mail, senha) | `/cadastro` |
| Esqueci a senha | `/esqueci-senha` |
| Criar nova senha (vem do link do e-mail) | `/redefinir-senha` |
| Painel (só logado) | `/painel` |

Quem não está logado é levado para `/login` automaticamente (arquivo `src/proxy.ts`).

## 1. Criar o projeto no Supabase

1. Entre em https://supabase.com e crie um projeto (região: São Paulo).
2. **SQL Editor > New query**: cole o conteúdo de `supabase/migrations/001_perfis.sql` e clique em **Run**.
   Isso cria a tabela `perfis` e preenche o perfil sozinho a cada cadastro.
3. **Authentication > URL Configuration**:
   - Site URL: `http://localhost:3000` (depois troque pelo endereço da Vercel)
   - Redirect URLs: adicione `http://localhost:3000/**` e, depois, `https://SEU-APP.vercel.app/**`

## 2. Rodar no seu computador

1. Copie `.env.example` para `.env.local` e cole a URL e a chave do projeto
   (Supabase > botão **Connect** ou **Project Settings > API Keys**).
2. No terminal, dentro desta pasta:
   ```
   npm run dev
   ```
3. Abra http://localhost:3000

## 3. Publicar na Vercel

1. Instale o Git e suba esta pasta para um repositório no GitHub.
2. Em https://vercel.com, **Add New > Project**, escolha o repositório.
3. Em **Environment Variables**, adicione as mesmas duas variáveis do `.env.local`.
4. Deploy. Depois, adicione o endereço `https://SEU-APP.vercel.app` no Supabase (passo 1.3).

## Login com Google (opcional)

1. No Google Cloud Console, crie credenciais OAuth (tipo "Aplicativo da Web").
   Em "URIs de redirecionamento autorizados", use o endereço que o Supabase mostra em
   **Authentication > Sign In / Providers > Google** (termina em `/auth/v1/callback`).
2. Cole o Client ID e o Client Secret nessa mesma tela do Supabase e ative o Google.

## Estrutura

```
src/
  proxy.ts                 protege as páginas (redireciona para /login)
  lib/supabase/            conexão com o Supabase (navegador, servidor, proxy)
  app/auth/actions.ts      entrar, cadastrar, esqueci a senha, sair, Google
  app/auth/callback/       recebe os links de e-mail e o retorno do Google
  app/(auth)/              telas de login, cadastro e senha
  app/painel/              primeira tela depois do login
supabase/migrations/       SQL das tabelas
```
