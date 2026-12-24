import { Router } from 'express';
import { db } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { optionalBoolean, requireText } from '../lib/validate.js';
import { haPackage, haState, spokenEmpty, spokenStock } from '../integrations/home-assistant.js';

export const homeAssistantRouter = Router();

homeAssistantRouter.use((req, res, next) => {
  const raw = db().prepare("SELECT value FROM settings WHERE key = 'features'").get()?.value;
  if (!raw || JSON.parse(raw).home_assistant !== true) {
    throw HttpError.notFound('Home Assistant ist in den Einstellungen ausgeschaltet');
  }
  next();
});

homeAssistantRouter.get('/state', async (req, res) => res.json(await haState()));
homeAssistantRouter.post('/leer', (req, res) => {
  res.json(spokenEmpty(requireText(req.body, 'name', { max: 120 }), optionalBoolean(req.body, 'alles') === 1));
});
homeAssistantRouter.post('/frage', (req, res) => res.json(spokenStock(requireText(req.body, 'name', { max: 120 }))));

/** Unter welcher Adresse die App gerade offen ist, weiß der Browser am besten. */
homeAssistantRouter.get('/package', (req, res) => {
  const origin = String(req.query.origin ?? `${req.protocol}://${req.get('host')}`);
  if (!/^https?:\/\/[A-Za-z0-9.[\]:-]+$/.test(origin)) throw HttpError.badRequest('Ungültige Adresse');
  res.type('text/yaml').send(haPackage(origin));
});
