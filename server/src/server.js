import dotenv from 'dotenv';
import app from './app.js';
import { closePool } from './config/db.js';
import { recargarMapaPermisosMetodos } from './middlewares/metodo-permission.middleware.js';

dotenv.config();

const PORT = process.env.PORT || 3000;

await recargarMapaPermisosMetodos();

const server = app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

async function shutdown(signal) {
  console.log(`\nRecibido ${signal}, cerrando servidor...`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));