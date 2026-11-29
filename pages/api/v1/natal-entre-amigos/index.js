import { createRouter } from 'next-connect';
import controller from 'infra/controller';
import natal from 'models/natal';

const router = createRouter();
router.get(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ years: await natal.list() });
});
router.post(async (req, res) => {
  return res.status(201).json({ year: await natal.create(req.body?.year) });
});
export default router.handler(controller.errorHandlers);
