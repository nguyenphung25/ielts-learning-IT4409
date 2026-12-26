import type { QueryClient } from '@tanstack/react-query';

export function refreshTopic(client: QueryClient, slug: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ['topics'] }),
    client.invalidateQueries({ queryKey: ['topic', slug] }),
    client.invalidateQueries({ queryKey: ['words'] }),
    client.invalidateQueries({ queryKey: ['home'] }),
  ]);
}
