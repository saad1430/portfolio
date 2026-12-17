import 'dotenv/config';
import { attachProductionHtmlHandler, createApiApp } from '../server/app.ts';

const app = createApiApp();
attachProductionHtmlHandler(app);

export default app;
