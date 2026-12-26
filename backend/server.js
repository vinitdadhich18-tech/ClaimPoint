import 'dotenv/config';
import { validateEnv } from './src/config/env.js';
import { logger } from './src/utils/logger.js';
import app from './src/app.js';

let config;
try {
  config = validateEnv(process.env);
} catch (err) {
  logger.error('Startup configuration error', { error: err.message });
  process.exit(1);
}

app.listen(config.PORT, '0.0.0.0', () => {
  logger.info(`ClaimPoint backend listening on 0.0.0.0:${config.PORT}`, {
    env: config.NODE_ENV,
  });
});
