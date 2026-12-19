import { Router, Response } from 'express';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth.js';
import { GDriveService } from '../modules/gdrive/gdriveService.js';

const router = Router();

router.use(authMiddleware);

router.get('/status', async (req: AuthenticatedRequest, res: Response) => {
  const status = await GDriveService.getStatus();
  res.json(status);
});

router.post('/connect', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { email, remoteName, backupFolder, tokenJson } = req.body || {};
    const status = await GDriveService.connect({
      email,
      remoteName,
      backupFolder,
      tokenJson,
    });
    res.json(status);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to connect Google Drive.' });
  }
});

router.post('/test', async (req: AuthenticatedRequest, res: Response) => {
  const status = await GDriveService.getStatus();
  res.json(status);
});

router.post('/disconnect', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { deleteRemote } = req.body || {};
    const status = await GDriveService.disconnect(Boolean(deleteRemote));
    res.json(status);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to disconnect Google Drive.' });
  }
});

export default router;
