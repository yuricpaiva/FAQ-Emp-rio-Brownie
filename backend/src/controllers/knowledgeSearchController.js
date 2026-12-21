const { searchPublishedArticles } = require('../services/knowledgeSearchService');

async function searchKnowledge(req, res) {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!query) return res.json({ articles: [] });
  const includeDrafts = ['creator', 'admin'].includes(req.user?.role);
  const articles = await searchPublishedArticles(query, { includeDrafts });
  return res.json({ articles });
}

module.exports = { searchKnowledge };
