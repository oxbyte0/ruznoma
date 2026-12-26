export { Buffer } from 'buffer';
export const setImmediate = (f, ...a) => setTimeout(f, 0, ...a);
