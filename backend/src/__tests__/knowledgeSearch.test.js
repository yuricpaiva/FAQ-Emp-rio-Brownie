const test = require('node:test');
const assert = require('node:assert/strict');
const { articleMatchesQuery, articleSearchHit } = require('../services/knowledgeSearchService');

test('articleMatchesQuery encontra palavra no conteúdo mesmo com acento diferente', () => {
  const article = {
    title: 'Como puxar o relatório',
    summary: 'Passo a passo',
    content: '<p>Abra o Everest e gere o relatório de encomendas.</p>',
    category: 'TI',
    author: 'Admin',
  };
  assert.equal(articleMatchesQuery(article, 'encomendas'), true);
  assert.equal(articleMatchesQuery(article, 'relatorio'), true);
  assert.equal(articleMatchesQuery(article, 'financeiro'), false);
  assert.equal(articleMatchesQuery(article, 'TI'), true);
  assert.equal(articleMatchesQuery({ ...article, category: 'Marketing', title: 'Campanha', summary: '', content: '<p>Texto da campanha.</p>' }, 'TI'), false);
});

test('articleSearchHit devolve trecho quando a palavra está no corpo', () => {
  const hit = articleSearchHit({
    id: 9,
    title: 'Como puxar o relatório',
    slug: 'como-puxar-o-relatorio',
    summary: 'Passo a passo',
    content: '<p>Abra o Everest e gere o relatório de encomendas da loja.</p>',
    category: 'TI',
    categorySlug: 'ti',
  }, 'encomendas');
  assert.equal(hit.to, '/artigo/como-puxar-o-relatorio');
  assert.match(hit.excerpt, /encomendas/i);
  assert.equal(hit.match, 'content');
});
