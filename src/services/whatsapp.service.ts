import axios from 'axios';

export class WhatsAppService {
    static async handleIncomingMessage(payload: any) {
        try {
            const entry = payload.entry?.[0];
            const changes = entry?.changes?.[0];
            const value = changes?.value;
            const message = value?.messages?.[0];
            const contact = value?.contacts?.[0];

            if (!message) return;

            // 1. Extract clean data
            const extractedData = {
                object: 'whatsapp',
                from: message.from,
                name: contact?.profile?.name || 'Unknown',
                timestamp: message.timestamp,
                type: message.type,
                message_id: message.id,
                content: this.extractMessageContent(message),
                raw: payload
            };

            console.log(`[Incoming] ${extractedData.name} (${extractedData.from}): ${JSON.stringify(extractedData.content)}`);

            // 2. Forward to user-configured URL
            const forwardUrl = process.env.FORWARD_WEBHOOK_URL;
            if (forwardUrl) {
                await axios.post(forwardUrl, extractedData);
                console.log(`Message forwarded to ${forwardUrl}`);
            }
        } catch (error) {
            console.error('Error processing incoming message:', error);
        }
    }

    private static extractMessageContent(message: any) {
        switch (message.type) {
            case 'text':
                return { text: message.text.body };
            case 'image':
                return { image_id: message.image.id, caption: message.image.caption };
            case 'interactive':
                const interactive = message.interactive;
                if (interactive.type === 'button_reply') {
                    return { button_text: interactive.button_reply.title, button_id: interactive.button_reply.id };
                } else if (interactive.type === 'list_reply') {
                    return { list_title: interactive.list_reply.title, list_id: interactive.list_reply.id };
                }
                return { interactive: 'unknown' };
            default:
                return { type: message.type, detail: 'Other content type' };
        }
    }

    static async sendMessage(to: string, messageData: any, type: string = 'text') {
        const token = process.env.WHATSAPP_API_TOKEN;
        const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
        const version = process.env.WHATSAPP_API_VERSION || 'v18.0';

        if (!token || !phoneNumberId) {
            throw new Error('Missing WhatsApp configuration (TOKEN or PHONE_NUMBER_ID)');
        }

        const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

        let payload: any = {
            messaging_product: 'whatsapp',
            to: to,
            type: type
        };

        // Construct payload based on type
        if (type === 'text') {
            payload.text = typeof messageData === 'string' ? { body: messageData } : messageData;
        } else if (type === 'template') {
            payload.template = messageData;
        } else {
            payload[type] = messageData;
        }

        try {
            const response = await axios.post(url, payload, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error: any) {
            const detail = error.response ? JSON.stringify(error.response.data) : error.message;
            console.error('Error sending message:', detail);
            throw new Error(`WhatsApp API Error: ${detail}`);
        }
    }
}
