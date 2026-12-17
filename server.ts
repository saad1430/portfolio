import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { attachProductionHtmlHandler, createApiApp } from './server/app.ts';
import { getStorageEngine, readPortfolio } from './server/db.ts';
import { injectPortfolioMeta, resolveRequestOrigin } from './server/metaHtml.ts';
import { DEFAULT_PORTFOLIO_DATA } from './src/data/portfolioData.ts';

const PORT = Number(process.env['PORT']) || 3000;

async function startServer() {
  const app = createApiApp();

  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api/') ||
        req.path.startsWith('/auth/') ||
        req.path.startsWith('/uploads/') ||
        req.path.startsWith('/src/') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/node_modules/') ||
        /\.[a-zA-Z0-9]{1,8}$/.test(req.path)
      ) {
        next();
        return;
      }

      try {
        const rawHtml = await fs.readFile(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const viteHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const portfolio = await readPortfolio().catch(() => DEFAULT_PORTFOLIO_DATA);
        const html = injectPortfolioMeta(viteHtml, portfolio, resolveRequestOrigin(req));
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
          .end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    attachProductionHtmlHandler(app);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio server running on port ${PORT} (${getStorageEngine()})`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
