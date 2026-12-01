import express from 'express';
import cors from 'cors';
import { testConnection } from './config/db.js';
import routes from './routes/index.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { middlewareCookies } from './utils/cookies.js';

const app = express();

const origenesLocales = [
  'http://localhost:5173',
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5174']),
].join(',');
const origenesPermitidos = (process.env.CLIENT_ORIGIN || origenesLocales)
  .split(',')
  .map((origen) => origen.trim())
  .filter(Boolean);

app.use(
  cors({
    credentials: true,
    origin(origen, callback) {
      if (!origen || origenesPermitidos.includes(origen)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json());
app.use(middlewareCookies);
app.use((req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode === 403) {
      console.warn(
        'Acceso denegado:',
        JSON.stringify({
          usuarioId: req.usuario?.id ?? null,
          empresaId: req.usuario?.empresa_id ?? null,
          metodo: req.method,
          ruta: req.originalUrl?.split('?')[0],
          codigo: res.locals.codigoDenegacion ?? null,
          fecha: new Date().toISOString(),
        })
      );
    }
  });
  next();
});

app.get('/health', async (req, res) => {
  try {
    const dbOk = await testConnection();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'unreachable',
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      database: 'error',
      message: err.message,
    });
  }
});

app.use('/api', routes);
app.use(errorMiddleware);

export default app;