/** The public free release never contacts experimental backends, even if the
 * host accidentally inherits old VITE_* variables. Local developers can test
 * those integrations explicitly against their own disposable backend. */
export const experimentalCloud = import.meta.env.DEV &&
  import.meta.env.VITE_PARENTHOOD_EXPERIMENTAL_CLOUD === 'true';
