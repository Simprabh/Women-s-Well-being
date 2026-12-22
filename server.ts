import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import healthRouter from './src/server/routes/health.js';
import profileRouter from './src/server/routes/profile.js';
import contactsRouter from './src/server/routes/contacts.js';
import contactInvitationsRouter from './src/server/routes/invitations.js';
import sosRouter from './src/server/routes/sos.js';
import trackingRouter from './src/server/routes/tracking.js';
import sharingRouter from './src/server/routes/sharing.js';
import safetyServicesRouter from './src/server/routes/safetyServices.js';
import streamingRouter from './src/server/routes/streaming.js';
import resourcesRouter from './src/server/routes/resources.js';
import gbvAnalyticsRouter from './src/server/routes/gbvAnalytics.js';
import pcosLogsRouter, { createPcosLogsRouter } from './src/server/routes/pcosLogs.js';
import assistantRouter from './src/server/routes/assistant.js';
import savedConversationsRouter from './src/server/routes/savedConversations.js';
import savedPromptsRouter from './src/server/routes/savedPrompts.js';
import learningRouter from './src/server/routes/learning.js';
import saferideRouter from './src/server/routes/saferide.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use('/api/saved-conversations', express.json({ limit: '220kb' }), savedConversationsRouter);
  app.use(express.json());

  // API routes
  app.use('/api/health', healthRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/contacts', contactsRouter);
  app.use('/api/contact-invitations', contactInvitationsRouter);
  app.use('/api/sos', sosRouter);
  app.use('/api/tracking', trackingRouter);
  app.use('/api/sharing', sharingRouter);
  app.use('/api/safety-services', safetyServicesRouter);
  app.use('/api/streaming', streamingRouter);
  app.use('/api/resources', resourcesRouter);
  app.use('/api/analytics/gbv', gbvAnalyticsRouter);
  app.use('/api/pcos/logs', pcosLogsRouter);
  app.use('/api/pcos/private-wellness', createPcosLogsRouter({ personal: true }));
  app.use('/api/assistant', assistantRouter);
  app.use('/api/saved-prompts', savedPromptsRouter);
  app.use('/api/learning', learningRouter);
  app.use('/api/saferide', saferideRouter);

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Safestride server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Safestride server:', err);
  process.exit(1);
});
