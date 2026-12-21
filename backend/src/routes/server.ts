import { Router, Response } from 'express';
import { ServerService } from '../modules/server/serverService.js';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/status', async (req: AuthenticatedRequest, res: Response) => {
  const status = await ServerService.getStatus();
  res.json(status);
});

router.post('/start', async (req: AuthenticatedRequest, res: Response) => {
  const force = Boolean(req.body?.force);
  const result = await ServerService.start(force);
  res.json(result);
});

router.post('/stop', async (req: AuthenticatedRequest, res: Response) => {
  const result = await ServerService.stop();
  res.json(result);
});

router.post('/restart', async (req: AuthenticatedRequest, res: Response) => {
  const result = await ServerService.restart();
  res.json(result);
});

router.post('/update', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await ServerService.updateGame();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update Palworld server.' });
  }
});

export default router;
