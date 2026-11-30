// Minimal event bus: lets a module react to another one without importing it (avoids import cycles)
const handlers = {};
export const on = (name, fn) => { (handlers[name] ||= []).push(fn); };
export const emit = (name, ...args) => { (handlers[name] || []).forEach((fn) => fn(...args)); };
