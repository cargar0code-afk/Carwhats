import express, { Request, Response } from 'express';
import bodyParser from 'body-parser';
import dotenv from 'dotenv';
import path from 'path';
import webhookRoutes from './routes/webhook.routes';
import apiRoutes from './routes/api.routes';
import WhatsAppClient from './services/whatsapp.client';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware to parse JSON bodies
app.use(bodyParser.json());

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '../public')));

// Routes
// Routes
app.use('/webhook', webhookRoutes);
app.use('/api', apiRoutes);

// N8N Compatibility Endpoint
// Matches the "Enviar a WhatsApp API" node in the user's workflow
app.post('/send-message', async (req: Request, res: Response) => {
    try {
        // N8N sends { text, chatId } based on the provided JSON
        console.log('📥 Recibido desde N8N:', JSON.stringify(req.body, null, 2));
        const { text, chatId, message, to } = req.body;

        // Support both N8N format and standard format
        const finalMessage = text || message;
        const finalTo = chatId || to;

        if (!finalMessage || !finalTo) {
            const missing = [];
            if (!finalMessage) missing.push('text/message');
            if (!finalTo) missing.push('chatId/to');

            console.error(`❌ Faltan campos requeridos: ${missing.join(', ')}`);
            return res.status(400).json({
                error: 'Bad request - check parameters',
                details: `Missing required fields: ${missing.join(', ')}. Received: ${JSON.stringify(req.body)}`
            });
        }

        const client = WhatsAppClient.getInstance();
        if (!client.isClientReady()) {
            return res.status(503).json({ error: 'WhatsApp client not ready' });
        }

        console.log(`📨 Enviando respuesta a ${finalTo} vía N8N:`, finalMessage);
        await client.sendMessage(finalTo, finalMessage);

        res.json({ success: true, message: 'Message sent via N8N endpoint' });
    } catch (error: any) {
        console.error('Error in /send-message:', error);
        res.status(500).json({ error: error.message });
    }
});

// QR Code page
app.get('/qr', (req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, '../public/qr.html'));
});

// Health check endpoint
app.get('/', (req: Request, res: Response) => {
    const client = WhatsAppClient.getInstance();
    const isReady = client.isClientReady();

    res.json({
        status: 'running',
        whatsapp_status: isReady ? 'ready' : (client.isAuth() ? 'authenticated_loading' : 'disconnected'),
        message: 'WhatsApp Integration Backend',
    });
});

// Initialize WhatsApp client
const initializeWhatsApp = async () => {
    try {
        const client = WhatsAppClient.getInstance();
        await client.initialize();
    } catch (error) {
        console.error('Failed to initialize WhatsApp client:', error);
    }
};

// Start server
app.listen(port, () => {
    console.log(`🚀 Server is running on port ${port}`);
    console.log(`📍 Health check: http://localhost:${port}`);
    console.log(`📡 API endpoint: http://localhost:${port}/api/send`);
    console.log('\n⏳ Initializing WhatsApp client...\n');

    // Initialize WhatsApp after server starts
    initializeWhatsApp();
});
