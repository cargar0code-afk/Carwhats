import { Router, Request, Response } from 'express';

const router = Router();

/**
 * GET /webhook/status
 * Simple status endpoint
 */
router.get('/status', (req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: 'Webhook endpoint is active',
        note: 'Messages are handled directly by WhatsApp Web client',
    });
});

export default router;
