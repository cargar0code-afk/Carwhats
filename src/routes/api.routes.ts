import { Router, Request, Response } from 'express';
import WhatsAppClient from '../services/whatsapp.client';

const router = Router();

// Middleware to verify API key
const verifyApiKey = (req: Request, res: Response, next: Function) => {
    const apiKey = req.headers['x-api-key'];
    const expectedApiKey = process.env.INTERNAL_API_KEY;

    if (!expectedApiKey) {
        return res.status(500).json({
            success: false,
            error: 'API key not configured on server',
        });
    }

    if (!apiKey || apiKey !== expectedApiKey) {
        return res.status(401).json({
            success: false,
            error: 'Unauthorized: Invalid API key',
        });
    }

    next();
};

/**
 * POST /api/send
 * Send a WhatsApp message
 * 
 * Body:
 * {
 *   "to": "5491112345678",  // Phone number with country code
 *   "message": "Hello!"
 * }
 * 
 * Headers:
 * X-API-Key: your_internal_api_key_here
 */
router.post('/send', verifyApiKey, async (req: Request, res: Response) => {
    try {
        const { to, message } = req.body;

        // Validate input
        if (!to || !message) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: to, message',
            });
        }

        // Check if WhatsApp client is ready
        const client = WhatsAppClient.getInstance();
        if (!client.isClientReady()) {
            return res.status(503).json({
                success: false,
                error: 'WhatsApp client is not ready. Please scan QR code first.',
            });
        }

        // Send message
        await client.sendMessage(to, message);

        return res.status(200).json({
            success: true,
            message: 'Message sent successfully',
            data: {
                to,
                message,
            },
        });
    } catch (error: any) {
        console.error('Error sending message:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Failed to send message',
        });
    }
});

/**
 * GET /api/status
 * Check WhatsApp connection status
 */
router.get('/status', (req: Request, res: Response) => {
    const client = WhatsAppClient.getInstance();
    const isReady = client.isClientReady();

    return res.status(200).json({
        success: true,
        connected: isReady,
        message: isReady
            ? 'WhatsApp is connected and ready'
            : 'WhatsApp is not connected. Please scan QR code.',
    });
});

/**
 * GET /api/qr-status
 * Get QR code status and data
 */
router.get('/qr-status', (req: Request, res: Response) => {
    const client = WhatsAppClient.getInstance();
    const qrCode = client.getQRCode();
    const authenticated = client.isAuth();

    return res.status(200).json({
        success: true,
        authenticated,
        qrCode,
    });
});

/**
 * GET /api/config/webhook
 * Get current webhook configuration
 */
router.get('/config/webhook', async (req: Request, res: Response) => {
    const client = WhatsAppClient.getInstance();
    const webhookUrl = await client.getWebhookConfig();

    return res.status(200).json({
        success: true,
        webhookUrl,
    });
});

/**
 * POST /api/config/webhook
 * Update webhook configuration
 */
router.post('/config/webhook', async (req: Request, res: Response) => {
    try {
        const { webhookUrl } = req.body;

        if (!webhookUrl) {
            return res.status(400).json({
                success: false,
                error: 'Webhook URL is required',
            });
        }

        const client = WhatsAppClient.getInstance();
        await client.setWebhookConfig(webhookUrl);

        return res.status(200).json({
            success: true,
            message: 'Webhook configuration updated successfully',
            webhookUrl,
        });
    } catch (error) {
        console.error('Error updating webhook config:', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to update webhook configuration',
        });
    }
});

/**
 * POST /api/logout
 * Logout from WhatsApp session
 */
router.post('/logout', async (req: Request, res: Response) => {
    try {
        const client = WhatsAppClient.getInstance();
        await client.logout();

        return res.status(200).json({
            success: true,
            message: 'Logged out successfully',
        });
    } catch (error) {
        console.error('Error logging out:', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to logout',
        });
    }
});

export default router;
