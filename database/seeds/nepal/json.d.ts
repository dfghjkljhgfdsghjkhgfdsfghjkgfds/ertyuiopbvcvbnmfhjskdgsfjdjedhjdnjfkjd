// The bundled datasets are large; they are typed by the loaders in
// backend/repositories/locations/bundled.ts instead of by the compiler.
declare module "*.json" {
  const value: unknown;
  export default value;
}
