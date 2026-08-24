import express from 'express';
import cors from 'cors';
import { env } from './lib/env.js';
import xpRouter from './routes/xp.js';
import streakRouter from './routes/streak.js';
import cefrRouter from './routes/cefr.js';
import vocabRouter from './routes/vocab.js';
import translateRouter from './routes/translate.js';
import roleplayRouter from './routes/roleplay.js';
import dailyPhrasesRouter from './routes/dailyPhrases.js';
import youtubeRouter from './routes/youtube.js';
import lyricsRouter from './routes/lyrics.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api/xp', xpRouter);
app.use('/api/streak', streakRouter);
app.use('/api/cefr', cefrRouter);
app.use('/api/vocab', vocabRouter);
app.use('/api/translate', translateRouter);
app.use('/api/roleplay', roleplayRouter);
app.use('/api/daily-phrases', dailyPhrasesRouter);
app.use('/api/youtube', youtubeRouter);
app.use('/api/lyrics', lyricsRouter);

// eslint-disable-next-line no-console
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err?.message ?? 'internal error' });
});

app.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`ritmo-server listening on :${env.PORT} (PocketBase: ${env.POCKETBASE_URL})`);
});
