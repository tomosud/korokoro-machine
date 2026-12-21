// Refresh local URLs from the leaves of the import graph up to the HTML.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const digest=text=>createHash('sha256').update(text).digest('hex').slice(0,12)

export function versions(write=false) {
  const changes=[], hashes=new Map()
  function sync(name,content) {
    const file=new URL(name,import.meta.url)
    if(readFileSync(file,'utf8')===content) return
    changes.push(name)
    if(write) writeFileSync(file,content)
  }
  function visit(name) {
    if(hashes.has(name)) return hashes.get(name)
    const source=readFileSync(new URL(name,import.meta.url),'utf8')
    let content=source.replace(/(['"])\.\/([\w-]+\.(?:js|svg|css))(?:\?v=[a-f0-9]+)?\1/g,
      (_,quote,child)=>quote+'./'+child+'?v='+visit(child)+quote)
    if(name==='index.html') {
      const base=content.replace(/data-version="[a-f0-9]+"/,'data-version=""')
      const version=digest(base)
      content=base.replace('data-version=""','data-version="'+version+'"')
      sync('version.txt',version+'\n')
    }
    sync(name,content)
    hashes.set(name,digest(content))
    return hashes.get(name)
  }
  visit('index.html')
  return changes
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  console.log('更新したファイル',versions(true))
}
