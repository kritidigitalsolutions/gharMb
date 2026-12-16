const assert = require('node:assert/strict');
const { test } = require('node:test');
const { publicArticleDetail } = require('../src/utils/publicArticleDetail');
const Blog = require('../src/models/blog.model');
const { getBlogBySlug } = require('../src/controllers/user/blog.controller');

const html = '<h2>Metro Line 9</h2><p>Property &amp; transit &#8377; &nbsp; खोज</p><ul><li>Open now</li><li>Future plans</li></ul><p><a href="https://example.invalid/a">Read more</a></p><style>DO_NOT_SHOW_STYLE</style><script>DO_NOT_SHOW_SCRIPT</script><img src="x" alt="DO_NOT_SHOW_IMAGE">';
const source = { title: 'Metro Line 9', slug: 'metro-line-9', content: html, isPublished: true };

test('default detail preserves the original HTML for the website and offers formatted plain text', () => {
  const result = publicArticleDetail({ toJSON: () => ({ ...source }) });
  assert.equal(result.content, html);
  assert.equal(result.contentFormat, 'html');
  assert.match(result.contentText, /Metro Line 9\n\nProperty & transit ₹ +खोज/);
  assert.match(result.contentText, /Open now[\s\S]*Future plans[\s\S]*Read more/);
  assert.doesNotMatch(result.contentText, /DO_NOT_SHOW|<[^>]+>|example\.invalid/);
});

test('text format puts plain text in content and does not mutate the source', () => {
  const result = publicArticleDetail(source, 'text');
  assert.equal(result.content, result.contentText);
  assert.equal(result.contentFormat, 'text');
  assert.equal(source.content, html);
  assert.equal(publicArticleDetail({ content: 'First\n\nSecond' }, 'text').content, 'First\n\nSecond');
  assert.equal(publicArticleDetail({ content: null }, 'text').content, '');
});

test('detail handler applies the mobile format, preserves related results and rejects drafts', async (t) => {
  const fake = { ...source, _id: '1', category: { _id: '2', name: 'Transport' } };
  let outcome = fake;
  t.mock.method(Blog, 'findOneAndUpdate', (query) => {
    assert.deepEqual(query, { slug: fake.slug, isPublished: true });
    return { populate: async () => outcome };
  });
  const related = [{ _id: '3', title: 'Related article' }];
  t.mock.method(Blog, 'find', () => ({
    populate() { return this; }, sort() { return this; }, limit() { return this; }, select() { return this; }, lean: async () => related,
  }));
  const request = async format => {
    const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
    await getBlogBySlug({ params: { slug: fake.slug }, query: { format } }, res, error => { throw error; });
    return res;
  };
  const plain = await request('text');
  assert.equal(plain.code, 200);
  assert.equal(plain.body.data.blog.contentFormat, 'text');
  assert.equal(plain.body.data.blog.content, plain.body.data.blog.contentText);
  assert.equal(plain.body.data.relatedBlogs[0].title, 'Related article');

  const website = await request(undefined);
  assert.equal(website.body.data.blog.content, html);
  outcome = null;
  const missing = await request('text');
  assert.equal(missing.code, 404);
});
