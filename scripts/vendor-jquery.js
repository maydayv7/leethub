import { copyFileSync } from 'node:fs';

copyFileSync('node_modules/jquery/dist/jquery.min.js', 'src/js/static/jquery.min.js');
copyFileSync('node_modules/jquery/LICENSE.txt', 'src/js/static/jquery.LICENSE.txt');
