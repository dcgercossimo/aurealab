import { createRouter } from 'next-connect';
import controller from 'infra/controller';
import { checkCsvToken } from 'lib/natal/csv-token';
import natal from 'models/natal';
import { ValidationError } from 'infra/errors';

const router = createRouter();
router.get(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json(await natal.read(req.query.ano));
});
router.post(async (req, res) => {
  let result;
  if (req.body?.type === 'roster') result = await natal.importRoster(req.query.ano, req.body.html);
  else if (req.body?.type === 'report') {
    const tokenStatus = checkCsvToken(req.headers['x-natal-csv-token']);
    if (tokenStatus === 'unconfigured')
      return res.status(503).json({ message: 'Token do CSV não configurado no servidor.' });
    if (tokenStatus === 'invalid') return res.status(403).json({ message: 'Token do CSV inválido.' });
    result = await natal.importReport(req.query.ano, req.body.csv, req.body.date);
  } else if (req.body?.type === 'link') result = await natal.link(req.query.ano, req.body.name, req.body.code);
  else throw new ValidationError({ message: 'Operação inválida.' });
  return res.status(200).json(result);
});
export default router.handler(controller.errorHandlers);
export const config = { api: { bodyParser: { sizeLimit: '2mb' } } };
