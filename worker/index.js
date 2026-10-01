import {createContentHandler} from './content.js';
import pdfs from '../src/book-pdfs.json' with {type:'json'};

export default createContentHandler({pdfs,assets:__DATA_ASSETS__,embedded:__EMBEDDED_ASSETS__});
