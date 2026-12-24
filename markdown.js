// Safe, lightweight Markdown renderer for DevForum
(function (global) {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInline(text) {
    let out = escapeHtml(text);

    // Inline code tokens first (protect from other transforms)
    const codeTokens = [];
    out = out.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code>${code}</code>`);
      return `@@CODE_${idx}@@`;
    });

    // Links: [label](https://...)
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });

    // Bold & italic
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, "$1<em>$2</em>");

    // Restore inline code tokens
    out = out.replace(/@@CODE_(\d+)@@/g, (_, idx) => codeTokens[Number(idx)] || "");
    return out;
  }

  function renderMarkdown(raw) {
    if (!raw) return "";
    const text = String(raw).replace(/\r\n/g, "\n");

    // Extract fenced code blocks
    const blocks = [];
    const placeholderText = text.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      const safeLang = (lang || "code").toLowerCase();
      const safeCode = escapeHtml(code.replace(/\n$/, ""));
      blocks.push(
        `<div class="code-block">` +
          `<div class="code-block-header">` +
            `<span>${safeLang}</span>` +
            `<button type="button" class="copy-code-btn" data-copy-code="1">Copy</button>` +
          `</div>` +
          `<pre><code>${safeCode}</code></pre>` +
        `</div>`
      );
      return `\n@@BLOCK_${idx}@@\n`;
    });

    const lines = placeholderText.split("\n");
    const html = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { html.push("</ul>"); inUl = false; }
      if (inOl) { html.push("</ol>"); inOl = false; }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        closeLists();
        continue;
      }

      const blockMatch = trimmed.match(/^@@BLOCK_(\d+)@@$/);
      if (blockMatch) {
        closeLists();
        html.push(blocks[Number(blockMatch[1])] || "");
        continue;
      }

      if (trimmed.startsWith("### ")) {
        closeLists();
        html.push(`<h3>${formatInline(trimmed.slice(4))}</h3>`);
      } else if (trimmed.startsWith("## ")) {
        closeLists();
        html.push(`<h2>${formatInline(trimmed.slice(3))}</h2>`);
      } else if (trimmed.startsWith("# ")) {
        closeLists();
        html.push(`<h1>${formatInline(trimmed.slice(2))}</h1>`);
      } else if (trimmed.startsWith("> ")) {
        closeLists();
        html.push(`<blockquote>${formatInline(trimmed.slice(2))}</blockquote>`);
      } else if (/^[-*]\s+/.test(trimmed)) {
        if (inOl) { html.push("</ol>"); inOl = false; }
        if (!inUl) { html.push("<ul>"); inUl = true; }
        html.push(`<li>${formatInline(trimmed.replace(/^[-*]\s+/, ""))}</li>`);
      } else if (/^\d+\.\s+/.test(trimmed)) {
        if (inUl) { html.push("</ul>"); inUl = false; }
        if (!inOl) { html.push("<ol>"); inOl = true; }
        html.push(`<li>${formatInline(trimmed.replace(/^\d+\.\s+/, ""))}</li>`);
      } else {
        closeLists();
        html.push(`<p>${formatInline(trimmed)}</p>`);
      }
    }

    closeLists();
    return html.join("\n");
  }

  function stripMarkdown(raw) {
    return String(raw || "")
      .replace(/```[\s\S]*?```/g, " [code] ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[#>*_~]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  global.DevMarkdown = {
    render: renderMarkdown,
    strip: stripMarkdown,
    escape: escapeHtml
  };
})(window);
