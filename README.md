# DevForum

A lightweight, local-first developer community forum built with zero dependencies using vanilla HTML, CSS, and JavaScript.

## Features

- **Discussions Feed**: Browse threads by category or tag, search full text (`/` shortcut), and sort by `Hot`, `Newest`, `Top`, or `Unanswered`.
- **Rich Markdown & Code Blocks**: Safe (HTML-escaped) Markdown rendering with live **Write / Preview** tabs and one-click code copy buttons.
- **Voting & Q&A**: Upvote/downvote threads and replies (reputation updates automatically), bookmark threads, and mark an **Accepted Answer** on threads you author.
- **Local-First Accounts**: Switch between demo developer profiles or create your own custom handle. All data persists in `localStorage`.
- **Dark & Light Themes**: Toggle themes from the top bar; preference is saved automatically.
- **Responsive Design**: Works on desktop, tablet, and mobile with a collapsible navigation drawer.

## Quick Start

No build step or package installation is required.

1. Clone the repository:
   ```bash
   git clone https://github.com/<your-username>/dev-forum.git
   cd dev-forum
   ```
2. Open `index.html` directly in your browser, **or** serve it locally:
   ```bash
   npx serve .
   ```

## Project Structure

```text
dev-forum/
├── index.html          # App shell, layout, and modals
├── styles.css          # Dark/light theme tokens and responsive styles
├── markdown.js         # Safe Markdown parser with fenced code blocks
├── data.js             # Seeded categories, users, and sample threads
├── app.js              # State management, persistence, and UI logic
├── .github/workflows/
│   └── pages.yml       # Optional GitHub Pages auto-deploy workflow
├── LICENSE             # MIT License
└── README.md
```

## Deploy to GitHub Pages

This repo includes `.github/workflows/pages.yml` for automatic deployment:

1. Push the repository to GitHub on the `main` branch.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. GitHub will publish your forum automatically to `https://<your-username>.github.io/<repo-name>/`.

## License

[MIT](LICENSE)
