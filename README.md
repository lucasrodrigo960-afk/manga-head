# Manga Head

Aplicativo web estilo **Letterboxd de Mangás** focado em catalogar, avaliar e registrar leituras **por volume individual (tankobon)** — com geração rápida de cards **9:16 (1080×1920)** para compartilhar nos Stories.

> **Importante:** o Manga Head **não** é um leitor de mangás e não hospeda páginas nem capítulos.

## Funcionalidades do MVP

- **Visão por Obra vs. Visão por Volume (`/manga/:id`)** com toggle em destaque, progresso por série e adição manual de volumes.
- **Busca em tempo real** via **Jikan API v4** (`/buscar`) com debounce de 500ms, skeletons de carregamento e cache local.
- **Registro rápido em modal** com 4 ações diretas: **Lido** (data de hoje editável), **Favorito**, **meia estrela (0,5–5,0)** e **impressão curta (280 caracteres)**.
- **Anti-spoiler nativo** com blur estilo Letterboxd e revelação em 1 clique.
- **Perfil (`/perfil`)** com **Top 4 Favoritos**, destaque **Lendo agora / Volume do mês** e **Diário de Leitura** agrupado por mês/ano.
- **Listas por "Vibe" (`/listas`)** com tags editoriais prontas.
- **Gerador de Cards 9:16 (Stories)** em 3 formatos (*Volume Finalizado*, *Top 4* e *Retrospectiva Mensal*) e 3 fundos (*Papel de Revista*, *Nanquim Preto* e *Blur da Capa*).
- **Tema claro / escuro** (*Papel de Revista* `#F4EFE6` ↔ *Nanquim Preto* `#141416`).

## Rodar localmente

```bash
npm install
npm run dev
```

## Deploy no Netlify

O projeto já inclui [netlify.toml](netlify.toml) e [public/_redirects](public/_redirects) configurados para SPA (React Router):

- **Build command:** `npm run build`
- **Publish directory:** `dist`

## Supabase (opcional)

Por padrão o app funciona 100% em `localStorage` com dados de exemplo. Para conectar ao Supabase:

1. Execute `supabase/schema.sql` no SQL Editor do seu projeto.
2. Copie `.env.example` para `.env` (ou configure as variáveis no painel do Netlify) e preencha:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
