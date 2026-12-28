import {readFileSync} from 'node:fs'
import * as catalog from './product.mjs'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
export function publicBook(){
  return {...read('dub.json'),...catalog,customers:read('../lifecycle/customers.json'),experiments:read('experiments.json')}
}
