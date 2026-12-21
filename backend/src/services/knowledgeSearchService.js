const { PrismaClient } = require('@prisma/client');
const { htmlToText, normalizeText } = require('./aiKnowledgeService');

const prisma = new PrismaClient();

function articleHaystack(article) {
  return normalizeText([
    article.title,
    article.summary,
    htmlToText(article.content),
    article.category,
    article.author,
  ].filter(Boolean).join(' '));
}

function articleMatchesQuery(article, query) {
  const terms = normalizeText(query).split(/[^a-z0-9]+/).filter((term) => term.length > 1);
  if (!terms.length) return false;
  const haystack = articleHaystack(article);
  const words = haystack.split(/[^a-z0-9]+/).filter(Boolean);
  return terms.every((term) => {
    if (term.length <= 2) return words.some((word) => word === term || word.startsWith(term));
    return haystack.includes(term);
  });
}

function excerptAround(text, query) {
  const source = String(text || '').replace(/\s+/g, ' ').trim();
  if (!source) return '';
  const normalized = normalizeText(source);
  const needle = normalizeText(query).trim();
  const index = needle ? normalized.indexOf(needle) : -1;
  const start = Math.max(0, (index >= 0 ? index : 0) - 48);
  const excerpt = source.slice(start, start + 148).trim();
  return `${start > 0 ? '…' : ''}${excerpt}${start + 148 < source.length ? '…' : ''}`;
}

function articleSearchHit(article, query) {
  const titleHit = normalizeText(article.title).includes(normalizeText(query).trim());
  const summaryHit = normalizeText(article.summary).includes(normalizeText(query).trim());
  const contentText = htmlToText(article.content);
  const match = titleHit ? 'title' : summaryHit ? 'summary' : 'content';
  const excerpt = match === 'content'
    ? excerptAround(contentText, query)
    : (article.summary || excerptAround(contentText, query));
  return {
    id: article.id,
    kind: 'article',
    title: article.title,
    slug: article.slug,
    category: article.category,
    categorySlug: article.categorySlug || '',
    excerpt,
    match,
    to: `/artigo/${article.slug}`,
  };
}

async function searchPublishedArticles(query, { includeDrafts = false, limit = 12 } = {}) {
  const search = String(query || '').trim();
  if (!search) return [];
  const articles = await prisma.article.findMany({
    where: includeDrafts ? {} : { status: 'published' },
    orderBy: { updatedAt: 'desc' },
  });
  const categories = await prisma.category.findMany({ select: { name: true, slug: true } });
  const slugByName = new Map(categories.map((category) => [category.name, category.slug]));
  return articles
    .filter((article) => articleMatchesQuery(article, search))
    .slice(0, Math.max(1, Math.min(Number(limit) || 12, 20)))
    .map((article) => articleSearchHit({ ...article, categorySlug: slugByName.get(article.category) || '' }, search));
}

module.exports = {
  articleMatchesQuery,
  articleSearchHit,
  searchPublishedArticles,
};
