import { Hono } from 'hono';
import { Env } from '../checkers/types';
import { getReport } from '../db/queries';

const report = new Hono<{ Bindings: Env }>();

report.get('/:id', async (c) => {
  const id = c.req.param('id');

  try {
    const data = await getReport(c.env.DB, id);
    if (!data) {
      return c.json({ error: 'not_found', message: 'Report not found.' }, 404);
    }
    return c.json(data);
  } catch {
    return c.json({ error: 'server_error', message: 'Failed to retrieve report.' }, 500);
  }
});

export default report;
