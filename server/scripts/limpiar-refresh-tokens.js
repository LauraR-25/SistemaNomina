import 'dotenv/config';
import { closePool } from '../src/config/db.js';
import { limpiarTokensVencidos } from '../src/services/refresh-token.service.js';

async function main() {
  const eliminados = await limpiarTokensVencidos();
  console.log(`refresh_token depurados: ${eliminados}`);
}

main()
  .catch((error) => {
    console.error('No se pudieron depurar los refresh_token:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
