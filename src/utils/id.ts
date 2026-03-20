export function generateId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const array = new Uint8Array(12);
  crypto.getRandomValues(array);
  let result = 'rpt_';
  for (const byte of array) {
    result += chars[byte % chars.length];
  }
  return result;
}
