import express from 'express';
import cors from 'cors';
import { execute } from './interpreter/interpreter';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.post('/execute', (req, res) => {
  const { code } = req.body as { code: string };
  if (typeof code !== 'string') {
    res.status(400).json({ error: 'Missing code field' });
    return;
  }
  const result = execute(code);
  res.json(result);
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`GoScript API running on http://localhost:${PORT}`);
});
