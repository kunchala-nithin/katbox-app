type Listener = () => void;
const listeners = new Set<Listener>();
export const subscribeAuth = (listener: Listener) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const notifyAuthChanged = () => {
  listeners.forEach((listener) => { try { listener(); } catch (error) { console.warn('[Admin auth event]', error); } });
};
export const triggerAuthChange = notifyAuthChanged;
