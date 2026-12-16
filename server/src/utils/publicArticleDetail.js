const { compile } = require('html-to-text');

const asText = compile({
  wordwrap: false,
  preserveNewlines: true,
  selectors: [
    { selector: 'a', options: { ignoreHref: true } },
    ...['img', 'script', 'style', 'iframe', 'template'].map(selector => ({ selector, format: 'skip' })),
    ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(selector => ({ selector, options: { uppercase: false } })),
  ],
});

function publicArticleDetail(article, requestedFormat) {
  const data = typeof article.toJSON === 'function' ? article.toJSON() : { ...article };
  const html = typeof data.content === 'string' ? data.content : '';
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
