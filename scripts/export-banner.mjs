import {createServer} from 'node:http';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const root=resolve('.'),frames=await mkdtemp(join(tmpdir(),'gfugulin-neural-frames-'));
const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root))throw Error('bad path');const data=await readFile(file);res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html'})[extname(file)]||'application/octet-stream');res.end(data)}catch{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;try{browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--disable-gpu','--no-sandbox']});const page=await browser.newPage({viewport:{width:1200,height:400},deviceScaleFactor:1});await page.goto(`http://127.0.0.1:${server.address().port}/scripts/banner.html`);await page.waitForFunction(()=>window.ready===true);
for(let i=0;i<180;i++){const b64=await page.evaluate(i=>{window.renderBanner(i/180);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},i);const data=Buffer.from(b64,'base64');await writeFile(join(frames,`frame-${String(i).padStart(3,'0')}.png`),data);if(i===0)await writeFile(join(root,'assets/profile-banner.png'),data);if(i%30===0)console.log(`Rendered ${i}/180`)}}finally{await browser?.close();server.close()}
const result=spawnSync(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','20','-i',join(frames,'frame-%03d.png'),'-filter_complex','[0:v]fps=12,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle','-loop','0',join(root,'assets/profile-banner.gif')],{stdio:'inherit'});if(result.status!==0)throw Error('ffmpeg GIF export failed');console.log('Export complete');await rm(frames,{recursive:true,force:true});
