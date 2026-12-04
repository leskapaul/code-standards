async function persist(): Promise<void> {
  await Promise.resolve();
}

export function startSync(): void {
  persist();
}
