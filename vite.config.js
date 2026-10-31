import {defineConfig} from 'vite';

// The managed development preview forwards this exact host. Production remains
// served by the existing authenticated Worker, independent of Vite's dev server.
export default defineConfig({server:{allowedHosts:['terminal.local']}});
