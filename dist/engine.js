export const VERSION = 1;
export const seed = () => ({version:VERSION,files:{
 '/Welcome.md':'# Welcome to Stratum\n\nA desktop organized around intent.\n\nTry “Organize my workspace” in the command bar. Review the plan, then run it. Every file change can be undone from Activity.\n\nThis public preview uses a built-in command parser, not a language model. Your workspace stays in this browser. Export a backup to keep a copy.\n\nFor real files and optional local AI, run the included native host from the GitHub repository.',
 '/launch-notes.md':'# Launch notes\n\nThe next desktop starts with a goal.\n\n- Build an intent-first shell\n- Make actions inspectable\n- Keep people in control\n- Ship an open prototype',
 '/ideas.txt':'An operating system that understands the task.\nFiles should remain yours.\nAI should propose, and the system should enforce permissions.',
 '/research.txt':'Questions to explore\n\nHow does an intent become a safe system action?\nWhich tasks deserve persistent context?\nWhat should an agent never do without review?',
 '/Projects/README.md':'# Your projects\n\nCreate a project from the command bar, or add your own files here.'},folders:['/Documents','/Projects'],history:[]});
export function pathOf(path){if(typeof path!=='string'||!path.trim())throw Error('A path is required.');const p='/'+path.replace(/^\/+|\/+$/g,'');if(p==='/')return p;if(p.length>240||p.slice(1).split('/').some(x=>x===''||x==='..'||x==='.'||/[\x00-\x1f\\]/.test(x)))throw Error('Use a workspace path without . or .. segments.');return p;}
export function validate(s){if(!s||s.version!==VERSION||typeof s.files!=='object'||!s.files||Array.isArray(s.files)||!Array.isArray(s.folders))throw Error('Not a Stratum workspace backup.');const files={};if(Object.keys(s.files).length>500)throw Error('Limit: 500 files.');let total=0;for(const [p,c] of Object.entries(s.files)){if(pathOf(p)!==p||p==='/'||typeof c!=='string')throw Error('Invalid file.');total+=c.length;if(c.length>200000)throw Error('File exceeds 200 KB text limit.');files[p]=c;}if(total>2000000)throw Error('Workspace exceeds 2 MB text limit.');const folders=[...new Set(s.folders.map(pathOf))].filter(p=>p!=='/');if(folders.length>500)throw Error('Too many folders.');for(const p of Object.keys(files)){if(folders.includes(p)||Object.keys(files).some(q=>q.startsWith(p+'/')))throw Error('File and folder paths conflict.');}for(const p of [...Object.keys(files),...folders]){let a=p.slice(0,p.lastIndexOf('/'));while(a){if(Object.hasOwn(files,a))throw Error('A parent path is a file.');if(!folders.includes(a))folders.push(a);a=a.slice(0,a.lastIndexOf('/'));}}return {version:VERSION,files,folders,history:[]};}
export function apply(state,actions,title='Workspace update'){
 const next=structuredClone(state);const before={files:structuredClone(state.files),folders:[...state.folders]};
 if(!Array.isArray(actions)||!actions.length||actions.length>100)throw Error('A plan must contain 1–100 actions.');
 for(const a of actions){const p=pathOf(a.path);if(p==='/')throw Error('The workspace root cannot be changed.');
 if(a.type==='mkdir'){if(Object.hasOwn(next.files,p))throw Error('A file already uses '+p);if(!next.folders.includes(p))next.folders.push(p);}
 else if(a.type==='write'){if(typeof a.content!=='string')throw Error('Text content is required.');next.files[p]=a.content;}
 else if(a.type==='move'){const to=pathOf(a.to);if(!Object.hasOwn(next.files,p))throw Error('File not found: '+p);if(Object.hasOwn(next.files,to)||next.folders.includes(to))throw Error('Destination exists: '+to);next.files[to]=next.files[p];delete next.files[p];}
 else if(a.type==='delete'){if(!Object.hasOwn(next.files,p))throw Error('File not found: '+p);delete next.files[p];}
 else throw Error('Unsupported action: '+a.type);
 }
 const clean=validate(next);return {...clean,history:[{id:globalThis.crypto.randomUUID(),title,time:new Date().toISOString(),count:actions.length,before},...(state.history||[])].slice(0,15)};
}
export function undo(state){if(!state.history?.length)throw Error('No changes to undo.');const [last,...rest]=state.history;return {...validate({version:VERSION,...last.before}),history:rest};}
export function planIntent(input,state){const text=input.trim(),lower=text.toLowerCase();
 if(/^(organize|tidy|clean up)\b/.test(lower)){const actions=[{type:'mkdir',path:'/Documents'}];for(const p of Object.keys(state.files)){if(p.lastIndexOf('/')===0&&p!=='/Welcome.md'){let to='/Documents'+p;let n=2;while(Object.hasOwn(state.files,to)||actions.some(a=>a.to===to))to='/Documents/'+n+++'-'+p.slice(1);actions.push({type:'move',path:p,to});}}if(actions.length===1)return {message:'Your workspace is already organized. Loose files are in Documents.'};return {title:'Organize your workspace',explanation:'Move loose text files into Documents. Keep your welcome guide on the desktop.',actions};}
 const project=text.match(/^(?:create|start|make)\s+(?:a\s+)?project(?:\s+(?:called|named))?\s+(.+)$/i);
 if(project){const name=project[1].replace(/["']/g,'').trim().replace(/[^a-zA-Z0-9 _-]/g,'').slice(0,60);if(!name)throw Error('Give your project a name.');const path='/Projects/'+name;if(state.folders.includes(path))throw Error('That project already exists.');return {title:'Create '+name,explanation:'Set up a project folder with a brief and a task list.',actions:[{type:'mkdir',path},{type:'write',path:path+'/README.md',content:'# '+name+'\n\n## Goal\nDescribe what you want to build.\n\n## Success criteria\nWhat should be true when this is done?\n'},{type:'write',path:path+'/Tasks.md',content:'# Tasks\n\n- [ ] Define the first milestone\n- [ ] Build the smallest useful version\n- [ ] Test the core flow\n- [ ] Share it\n'}]};}
 const note=text.match(/^(?:create|write|make)\s+(?:a\s+)?note(?:\s+(?:called|named))?\s+(.+)$/i);
 if(note){const name=note[1].replace(/["']/g,'').trim().replace(/[^a-zA-Z0-9 _-]/g,'').slice(0,60);if(!name)throw Error('Give the note a name.');const p='/Documents/'+name+'.md';if(Object.hasOwn(state.files,p))throw Error('That note already exists.');return {title:'Create note: '+name,explanation:'Create an editable Markdown note in Documents.',actions:[{type:'write',path:p,content:'# '+name+'\n\n'}]};}
 const find=text.match(/^(?:find|search)(?:\s+for)?\s+(.+)$/i);if(find)return {search:find[1],message:'Searching file names and contents for “'+find[1]+'”.'};
 if(/\b(open|show)\b.*\b(files|terminal|activity|settings|system)\b/.test(lower))return {open:lower.match(/\b(files|terminal|activity|settings|system)\b/)[1]};
 return {message:'Built-in mode supports: “Organize my workspace”, “Create a project called Apollo”, “Create a note called Ideas”, “Find launch”, and “Open terminal”. For open-ended planning, run the local host with Ollama.'};
}
export function tokenize(command){return command.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)?.map(s=>s.replace(/^(["'])(.*)\1$/,'$2'))||[];}
export function terminal(command,state){const [cmd,...args]=tokenize(command);if(!cmd)return {output:''};const p=args[0]?pathOf(args[0]):'/';
 if(cmd==='help')return {output:'Workspace terminal · no host shell execution\nhelp | ls [path] | cat <file> | mkdir <path> | touch <file>\nmv <file> <destination> | rm <file> | pwd | clear\nUse quotes around names with spaces. Paths are relative to /.'};
 if(cmd==='pwd')return {output:'/'};
 if(cmd==='ls')return {output:[...state.folders.filter(x=>x.startsWith(p==='/'?'/':p+'/')&&x.slice((p==='/'?'/':p+'/').length).indexOf('/')<0).map(x=>x+'/'),...Object.keys(state.files).filter(x=>x.startsWith(p==='/'?'/':p+'/')&&x.slice((p==='/'?'/':p+'/').length).indexOf('/')<0)].join('\n')||'(empty)'};
 if(cmd==='cat'){if(!args[0]||!Object.hasOwn(state.files,p))throw Error('File not found.');return {output:state.files[p]};}
 if(cmd==='clear')return {clear:true};
 if(['mkdir','touch','rm','mv'].includes(cmd)){if(!args[0]||(cmd==='mv'&&!args[1]))throw Error('Missing path. Try help.');const a=cmd==='mkdir'?{type:'mkdir',path:p}:cmd==='touch'?{type:'write',path:p,content:state.files[p]??''}:cmd==='rm'?{type:'delete',path:p}:{type:'move',path:p,to:args[1]};return {actions:[a],output:'Done.'};}
 throw Error('Unknown command. Type help for supported workspace commands.');
}
