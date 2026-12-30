// Node does not know pictures. For the tools without a card every scan is an empty name.
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => (/\.(webp|jpg|png|mp3|ogg|bin)(\?|$)/.test(url) ? { format: 'module', source: "export default '';", shortCircuit: true } : next(url, ctx)) });
