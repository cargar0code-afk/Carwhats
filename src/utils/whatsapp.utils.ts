import crypto from 'crypto';
import { Request } from 'express';

export function verifySignature(req: Request, buf: Buffer, encoding: string): void {
    const signature = req.headers['x-hub-signature-256'] as string;
    if (!signature) {
        throw new Error('No signature found on request');
    } else {
        const elements = signature.split('=');
        const signatureHash = elements[1];
        const expectedHash = crypto
            .createHmac('sha256', process.env.WHATSAPP_APP_SECRET || '')
            .update(buf)
            .digest('hex');

        if (signatureHash !== expectedHash) {
            console.error('Signature mismatch:', { signatureHash, expectedHash });
            throw new Error('Couldn\'t validate the request signature.');
        }
    }
}
