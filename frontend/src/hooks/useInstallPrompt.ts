import { useCallback, useEffect, useState } from 'react';
import {
  getInstallPrompt,
  promptInstall,
  subscribeToInstallPrompt,
  type InstallPromptEvent,
} from '@/lib/install';

/**
 * Chrome/Android fire `beforeinstallprompt`; iOS does not. When it is available
 * we surface one "Add to home screen" row on the profile page.
 */
export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(getInstallPrompt);

  useEffect(() => subscribeToInstallPrompt(setDeferred), []);

  const install = useCallback(async () => promptInstall(), []);

  return { canInstall: deferred !== null, install };
}
