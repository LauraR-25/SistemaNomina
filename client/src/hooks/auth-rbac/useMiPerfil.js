import { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api.js';

export function useMiPerfil() {
  const [perfil, setPerfil] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const resultado = await api.get('/auth/mi-perfil');

      if (resultado.ok) {
        setPerfil(resultado.data);
      } else {
        setError(resultado.message);
      }
    } catch {
      setError('No se pudo cargar el perfil.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;

    api
      .get('/auth/mi-perfil')
      .then((resultado) => {
        if (!activo) return;
        if (resultado.ok) {
          setPerfil(resultado.data);
        } else {
          setError(resultado.message);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!activo) return;
        setError('No se pudo cargar el perfil.');
        setLoading(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  return { perfil, loading, error, cargar };
}

export default useMiPerfil;
