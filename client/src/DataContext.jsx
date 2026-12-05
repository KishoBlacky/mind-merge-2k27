import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from './lib/api';

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

export function DataProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [events, setEvents] = useState([]);
  const [state, setState] = useState({ loading: true, error: null });

  const load = useCallback(async () => {
    setState({ loading: true, error: null });
    try {
      const [c, e] = await Promise.all([api.config(), api.events()]);
      setConfig(c);
      setEvents(e.events);
      setState({ loading: false, error: null });
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return <Ctx.Provider value={{ config, events, ...state, reload: load }}>{children}</Ctx.Provider>;
}
