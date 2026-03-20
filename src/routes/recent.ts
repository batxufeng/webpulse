import { Hono } from 'hono';
import { Env } from '../checkers/types';
import { getRecentScans } from '../db/queries';

const recent = new Hono<{ Bindings: Env }>();

recent.get('/', async (c) => {
  try {
    const scans = await getRecentScans(c.env.DB);
    return c.json({ scans });
  } catch {
    return c.json({ scans: [] });
  }
});

export default recent;
