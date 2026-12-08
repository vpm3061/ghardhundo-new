import { registerHooks } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
registerHooks({
  resolve(specifier,context,nextResolve) {
    if(specifier==='next/navigation') return nextResolve('next/navigation.js',context)
    if(specifier==='next/link') return nextResolve('next/link.js',context)
    if(specifier.startsWith('./') && context.parentURL) {
      const base=new URL(specifier,context.parentURL)
      if(existsSync(fileURLToPath(base)+'.tsx')) return nextResolve(base.href+'.tsx',context)
    }
    if(specifier.startsWith('@/')) {
      const base=new URL('../'+specifier.slice(2),import.meta.url)
      for(const suffix of ['.ts','.tsx']) if(existsSync(fileURLToPath(base)+suffix)) return nextResolve(base.href+suffix,context)
    }
    return nextResolve(specifier,context)
  },
  load(url,context,nextLoad) {
    if(url.endsWith('.tsx')) return {format:'module',shortCircuit:true,source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText}
    return nextLoad(url,context)
  }
})
