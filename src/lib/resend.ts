import { Resend } from 'resend';

const apiKey = import.meta.env.RESEND_API_KEY || process.env.RESEND_API_KEY;
if (!apiKey) console.error('RESEND_API_KEY is not set: emails will not be sent.');

// Resend's constructor throws when the key is missing, which would stop every
// route that imports it from loading, form saves included. A placeholder key
// keeps those routes working; sends then fail with an auth error, which the
// callers already catch and log.
export const resend = new Resend(apiKey || 're_missing_key');

// Sent from nagayakshi.org for now: naagafoundation.org isn't verified in the
// shared Resend account yet. Switch to connect@naagafoundation.org once it is.
export const FROM = 'Naaga Foundation <info@nagayakshi.org>';
