const { compile } = require('html-to-text');

const asText = compile({
  wordwrap: false,
  preserveNewlines: true,
  selectors: [
    { selector: 'a', options: { ignoreHref: true } },
    { selector: 'ul', options: { itemPrefix: ' • ' } },
    ...['img', 'script', 'style', 'iframe', 'template'].map(selector => ({ selector, format: 'skip' })),
    ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(selector => ({ selector, options: { uppercase: false } })),
  ],
});


function titleKey(value) {
  return value.normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
}

function formatArticleHtml(html, title) {
  // The article screen already renders the title. Strip only a matching first paragraph/heading.
  const first = /^\s*<(p|h[1-6])\b[^>]*>([\s\S]*?)<\/\1\s*>/i.exec(html);
  if (first && !/<(?:img|video|iframe|audio|a)\b/i.test(first[2]) && typeof title === 'string' && title.trim() && titleKey(asText(first[2])) === titleKey(title)) {
    html = html.slice(first[0].length);
  }

  // Older pasted articles used "Bullet" before bold labels instead of a real list item.
  // Require a bold label ending in a colon so ordinary paragraphs about bullets stay intact.
  const pastedItem = /<p\s*>\s*Bullet(?:\s|&nbsp;|&#160;)+((?:<(?:strong|b)\b[^>]*>)[^<]+:\s*<\/(?:strong|b)\s*>[\s\S]*?)<\/p\s*>/gi;
  const items = [...html.matchAll(pastedItem)];
  if (!items.length) return html;

  let output = '';
  let cursor = 0;
  let listOpen = false;
  for (const match of items) {
    const gap = html.slice(cursor, match.index);
    if (!listOpen || gap.trim()) {
      if (listOpen) output += '</ul>';
      output += gap + '<ul>';
      listOpen = true;
    }
    output += '<li>' + match[1] + '</li>';
    cursor = match.index + match[0].length;
  }
  return output + '</ul>' + html.slice(cursor);
}

function publicArticleDetail(article, requestedFormat) {
  const data = typeof article.toJSON === 'function' ? article.toJSON() : { ...article };
  const html = formatArticleHtml(typeof data.content === 'string' ? data.content : '', data.title);
  const contentText = asText(html).replace(/\u00a0/g, ' ').trim();
  const isText = typeof requestedFormat === 'string' && requestedFormat.toLowerCase() === 'text';

  return {
    ...data,
    content: isText ? contentText : html,
    contentText,
    contentFormat: isText ? 'text' : 'html',
  };
}

module.exports = { publicArticleDetail };
