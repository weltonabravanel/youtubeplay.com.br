# YouTubePlay BR — GitHub Pages + Domínio Personalizado

Projeto React + Vite pronto para publicar no **GitHub Pages** com domínio personalizado **`youtubeplay.com.br`**.

## DNS no Registro.br
- **Tipo A (`@`)**: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
- **Tipo CNAME (`www`)**: `<seu-usuario>.github.io`
- O arquivo `public/CNAME` já está configurado com `youtubeplay.com.br` e copiado para `dist/CNAME` no build.

## GitHub Pages
1. Envie o projeto para o repositório no GitHub (branch `main`).
2. Vá em **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Em **Custom domain**, informe `youtubeplay.com.br` e ative **Enforce HTTPS**.
4. O arquivo `public/404.html` mantém as rotas `/watch?v=ID` funcionando após reload no GitHub Pages.
