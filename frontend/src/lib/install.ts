export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
const subscribers = new Set<(event: InstallPromptEvent | null) => void>();

function publish() {
  for (const subscriber of subscribers) subscriber(deferredPrompt);
}

// Captured at module load so we never miss an early beforeinstallprompt event.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    publish();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    publish();
  });
}

export function getInstallPrompt(): InstallPromptEvent | null {
  return deferredPrompt;
}

export function subscribeToInstallPrompt(
  subscriber: (event: InstallPromptEvent | null) => void,
): () => void {
  subscribers.add(subscriber);
  return () => {
    subscribers.delete(subscriber);
  };
}

export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false;
  await deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  if (choice.outcome === 'accepted') {
    deferredPrompt = null;
    publish();
    return true;
  }
  return false;
}
