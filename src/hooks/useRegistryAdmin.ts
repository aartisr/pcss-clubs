import { useEffect, useState } from 'react';
import { fetchRegistryPermissions } from '../data/registryApi';

export function useRegistryAdmin(enabled: boolean): boolean {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (!enabled) { setIsAdmin(false); return; }
    let active = true;
    void fetchRegistryPermissions()
      .then(({ admin }) => { if (active) setIsAdmin(admin); })
      .catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [enabled]);
  return isAdmin;
}
