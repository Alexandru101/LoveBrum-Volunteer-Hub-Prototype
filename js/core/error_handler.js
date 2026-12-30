class PageError extends Error {}

function create_page_error(filename, func_name, message, cause) {
  // Keep the original context when an error passes through multiple handlers.
  if (cause instanceof PageError) return cause;

  return new PageError(`Filename - ("${filename}") | Function - ("${func_name}"): ${message}`, { cause });
}

export default function throw_page_error(filename, func_name, message, cause) {
  throw create_page_error(filename, func_name, message, cause);
};

// Event handlers run after main() has finished and can recover locally.
export function report_page_error(filename, func_name, message, cause) {
  console.error(create_page_error(filename, func_name, message, cause));
};