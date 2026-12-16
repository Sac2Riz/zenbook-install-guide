// Generic values (user name, hostname, Wi-Fi name) substituted into commands.
let defaults = {};

export function init(values) { defaults = { ...values }; }

export const value = name => defaults[name] ?? '';

// Raw command text with placeholders replaced: this is exactly what Copy puts in the clipboard.
export function fill(command) {
  return command.replace(/\{\{(\w+)\}\}/g, (m, name) => (name in defaults ? value(name) : m));
}
