export default function throw_page_error(filename, func_name, message) {
  // Throw error so the caller's try/catch in main() handles it
  throw new Error(`Filename - ("${filename}") | Function - ("${func_name}"): ${message}`);
};