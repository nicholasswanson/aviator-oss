// Optional adapter for the Dub case study. Use a clean export of the exact
// Git tree. Only artifacts recorded by the browser leave the build machine.
import {readFileSync,existsSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {materialize} from './tree.mjs'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import ts from 'typescript'
import postcss from 'postcss'
import tailwind from 'tailwindcss'
import forms from '@tailwindcss/forms'
import typography from '@tailwindcss/typography'
import radix from 'tailwindcss-radix'
import queries from '@tailwindcss/container-queries'
const require=createRequire(import.meta.url)
const font=readFileSync(require.resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),'base64')
const read=path=>readFileSync(path,'utf8')

// Read the theme's literal values. Never evaluate a Tailwind config or load
// plugins from the repository on the machine doing the capture.
function theme(path){
  const ast=ts.createSourceFile(path,read(path),ts.ScriptTarget.Latest,true)
  function literal(node){
    if(ts.isStringLiteral(node))return node.text
    if(ts.isNumericLiteral(node))return +node.text
    if(ts.isArrayLiteralExpression(node))return node.elements.map(literal)
    if(ts.isObjectLiteralExpression(node))return Object.fromEntries(node.properties.filter(ts.isPropertyAssignment).map(p=>[p.name.text,literal(p.initializer)]))
    if(node.kind===ts.SyntaxKind.TrueKeyword)return true
    if(node.kind===ts.SyntaxKind.FalseKeyword)return false
    throw Error('Nonliteral theme value '+node.getText(ast).slice(0,60))
  }
  let result
  function visit(node){
    if(ts.isPropertyAssignment(node)&&node.name.text==='theme')result=literal(node.initializer)
    else ts.forEachChild(node,visit)
  }
  visit(ast)
  if(!result)throw Error('Missing theme')
  return result
}

export const checks={
  '/[slug]/links/folders':'input',
  '/login':'input[type=email]',
  '/register':'input[type=email]',
  '/forgot-password':'input',
  '/auth/reset-password/[token]':'input[type=password]',
  '/onboarding/plan':'button',
}
function dataModule(id){
  const empty='export default function empty(){return null}'
  const pass='export const pass=p=>p.children'
  if(id==='@dub/prisma'||id==='@/lib/prisma')return 'export const prisma={passwordResetToken:{findUnique:async()=>({token:"fixture"})}}'
  const table={
    'posthog-js':'export default {}',
    '@/lib/stripe/client':'export const getStripe=()=>null',
    '@/lib/plans/has-partner-access':'export const wouldLosePartnerAccess=()=>false',
    '@/lib/plans/would-lose-advanced-features':'export const wouldLoseAdvancedFeatures=()=>false',
    '../modals/plan-change-confirmation-modal':empty+';export const usePlanChangeConfirmationModal=()=>({PlanChangeConfirmationModal:empty})',
    '../modals/start-paid-plan-modal':empty+';export const useStartPaidPlanModal=()=>({StartPaidPlanModal:empty})',
    '../modals/switch-trial-plan-modal':empty+';export const useSwitchTrialPlanModal=()=>({SwitchTrialPlanModal:empty})',
    './use-onboarding-progress':'export const useOnboardingProgress=()=>({})',
    '../../use-onboarding-progress':'export const useOnboardingProgress=()=>({})',
    '../../use-onboarding-product':'export const useOnboardingProduct=()=>"links"',
    'app/app.dub.co/(onboarding)/onboarding/use-onboarding-trial-variant':'export const useOnboardingTrialVariant=()=>({isTrialVariant:true})',
    'next/navigation':'export const useRouter=()=>({}),usePathname=()=>location.pathname,useSearchParams=()=>new URLSearchParams(),useParams=()=>({slug:"sample"})',
    'next/link':'export default "a"',
    'next/image':'export default "img"',
    'next-auth/react':'export const signIn=()=>{},useSession=()=>({data:{user:{email:"alex@studio.example"}}})',
    'next-safe-action/hooks':'export const useAction=()=>({})',
    'next-plausible':'export const usePlausible=()=>()=>{}',
    'sonner':'export const toast={}',
    'motion/react':pass+'; export const motion=new Proxy({},{get:(_,key)=>key}),AnimatePresence=pass,LayoutGroup=pass',
    '@/lib/swr/use-workspace':'export default ()=>({id:"ws_sample",slug:"sample",name:"Sample",plan:window.route==="/onboarding/plan"?"free":"pro",role:"owner",defaultFolderId:"2"})',
    '@/lib/swr/use-folders':'export default ()=>({folders:["Campaigns","Brand assets","Product launches","Social","Partnerships"].map((name,i)=>({name,id:String(i+1),accessLevel:"write",type:"default"})),isValidating:false})',
    '@/lib/swr/use-folders-count':'export default ()=>({data:5})',
    '@/lib/swr/use-folder-link-count':'export const useFolderLinkCount=({folderId})=>({folderLinkCount:[6,4,3,5,4,2][+folderId||0]})',
    '@/lib/swr/use-folder-permissions':'export const useCheckFolderPermission=()=>true,useFolderPermissions=()=>({})',
    '@/lib/client-access-check':'export const clientAccessCheck=()=>({})',
    '@/lib/zod/schemas/folders':'export const FOLDERS_MAX_PAGE_SIZE=50',
    '@/lib/zod/schemas/auth':'export const resetPasswordSchema={},signUpSchema={}',
    '@/lib/middleware/utils/is-valid-internal-redirect':'export const getValidInternalRedirectPath=()=>null',
    '@/lib/actions/check-account-exists':'export const checkAccountExistsAction=()=>{}',
    "@/lib/actions/request-password-reset":"export const requestPasswordResetAction=()=>{}",
    '@/lib/actions/send-otp':'export const sendOtpAction=()=>{}',
    './hooks':'export const useResizeObserver=()=>null',
    './tooltip':pass+'; export const Tooltip=pass',
    '../main-nav':'import {createContext} from "react";export const SideNavContext=createContext({})',
    './page-content-old':'export {}',
    './request-edit-button':empty+';export {empty as RequestFolderEditAccessButton}',
    './edit-folder-sheet':empty+';export const useEditFolderSheet=()=>({EditFolderSheet:empty})',
    '../folders/add-folder-form':empty+';export {empty as AddFolderForm}',
    '../shared/icons':'export {default as ThreeDots} from "@/ui/shared/icons/three-dots";export {default as Delete} from "@/ui/shared/icons/delete"',
    '../modals/rename-folder-modal':empty+';export const useRenameFolderModal=()=>({RenameFolderModal:empty})',
    '../modals/delete-folder-modal':empty+';export const useDeleteFolderModal=()=>({DeleteFolderModal:empty})',
    '../modals/set-default-folder-modal':empty+';export const useDefaultFolderModal=()=>({DefaultFolderModal:empty})',
    '../modals/share-dashboard-modal':empty+';export const useShareDashboardModal=()=>({ShareDashboardModal:empty})',
    '@/ui/auth/register/verify-email-form':empty+';export {empty as VerifyEmailForm}',
  }
  if(Object.hasOwn(table,id))return table[id]
}

function library(root,id){
  const lib='packages/ui/src/',utils='packages/utils/src/'
  const price=['pricing','pricing/pricing-plans','pricing/pricing-plan-taglines','pricing/pricing-plan-main-features','pricing/trial-limits']
  if(id==='@dub/utils')return [
    ...price.flatMap(f=>['.ts','.tsx'].map(ext=>utils+'constants/'+f+ext)).filter(f=>existsSync(join(root,f))).map(f=>'export * from "'+f+'"'),
    'export * from "'+utils+'functions/cn"', 'export * from "'+utils+'functions/nformatter"',
    'export const constructMetadata=()=>({}), APP_DOMAIN="https://app.dub.co",truncate=t=>t,capitalize=s=>s[0].toUpperCase()+s.slice(1),pluralize=(s,n)=>s+(n===1?"":"s")'
  ].join('\n')
  const paths=['empty-state','icons/plan-feature-icons','toggle-group','switch','badge','button','input','client-only','dots-pattern','animated-size-container','pagination-controls',
    'icons/loading-spinner','icons/github','icons/google','icons/copy','icons/dub-product-icon',
    ...['check','input-password','calendar-refresh','circle-check','circle-check-fill','circle-xmark','globe','eye','eye-slash','folder','folder-bookmark','folder-lock','folder-plus','folder-shield','lines-y','layout-sidebar','magnifier','pen-writing','referred-via'].map(n=>'icons/nucleo/'+n)]
  return [
    ...paths.filter(f=>existsSync(join(root,lib+f+'.tsx'))).map(f=>'export * from "'+lib+f+'"'),
    'export {HelpCircle as InfoTooltip} from "lucide-react"',
    'export const useMediaQuery=()=>({isMobile:innerWidth<768,isDesktop:innerWidth>=1024}),useRouterStuff=()=>({queryParams:()=>{},searchParams:new URLSearchParams()}),usePagination=(size)=>({pagination:{pageIndex:1,pageSize:size}})',
    'export const useCurrentSubdomain=()=>({subdomain:"app"}), useLocalStorage=()=>[undefined,()=>{}],useKeyboardShortcut=()=>{},useCopyToClipboard=()=>[false,()=>{}]',
    'export const STAGGER_CHILD_VARIANTS={},AdvancedLinkFeaturesTooltip=p=>p.children',
    'export const TooltipContent=()=>null,Modal=()=>null,Popover=p=>p.children,Tooltip=p=>p.children'
  ].join('\n')
}

// Only provider boundaries and inactive states are fixture-backed. The
// route, components, copy, interactions' initial state and styles come from Git.
export async function compile(root,pages){
  const imports=pages.map(({file},i)=>'import Page'+i+' from '+JSON.stringify('./'+file))
  const body=imports.join('\n')+'\n'+
    'import {createRoot} from "react-dom/client";import React from "react";'+
    'const Page=['+pages.map((_,i)=>'Page'+i).join(',')+'][window.screenIndex];'+
    'async function show(){const app=Page.constructor.name==="AsyncFunction"?await Page({params:Promise.resolve({token:"fixture"}),searchParams:Promise.resolve({product:"links"})}):React.createElement(Page);createRoot(document.body).render(app)};show()'
  const result=await build({
    stdin:{resolveDir:root,contents:body,loader:'jsx'},absWorkingDir:root,
    nodePaths:[dirname(dirname(require.resolve('react/package.json')))],
    bundle:true,write:false,logLevel:'silent',metafile:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_APP_NAME':'"Dub"','process.env':'{}'},
    plugins:[{name:'dub-sources',setup(api){
      api.onResolve({filter:/.*/},a=>{
        const id=a.path
        if(id.includes('(ee)'))throw Error('Enterprise routes are excluded')
        if(id==='@dub/ui'||id==='@dub/utils'||id==='@dub/ui/icons'||id==='./icons'&&a.importer.includes('packages/ui/src/')){
          return {path:id==='@dub/utils'?id:'@dub/ui',namespace:'library'}
        }
        if(id.endsWith('/functions')&&a.importer.includes('packages/utils/src/constants'))return {path:join(root,'packages/utils/src/functions/nformatter.ts')}
        if(dataModule(id))return {path:id,namespace:'service'}
        if(id.startsWith("@/lib/")&&!id.endsWith('/stripe/is-eligible-for-trial')&&!id.includes("e2e")&&!id.endsWith("folder/constants"))throw Error("Unknown dependency "+id)
        if(id.startsWith('@/')||id.startsWith('packages/')){
          const base=resolve(root,id.replace(/^@\//,'apps/web/'))
          const path=['','.tsx','.ts','/index.tsx','/index.ts'].map(p=>base+p).find(p=>existsSync(p)&&/\.[tj]sx?$/.test(p))
          if(!path)throw Error('Source not found '+id)
          return {path}
        }
      })
      api.onLoad({filter:/.*/,namespace:'library'},a=>({contents:library(root,a.path),resolveDir:root}))
      api.onLoad({filter:/.*/,namespace:'service'},a=>({contents:dataModule(a.path),resolveDir:root}))
    }}]
  })
  const files=Object.keys(result.metafile.inputs).filter(k=>/^(apps|packages)\//.test(k))
  const content=files.map(f=>({raw:read(join(root,f)),extension:'tsx'}))
  const dir=join(root,'packages/tailwind-config')
  const config={theme:theme(join(dir,'tailwind.config.ts')),content,plugins:[forms,typography,radix,queries],darkMode:'class'}
  const themeFile=join(dir,'themes.css')
  const globalCSS=read(join(root,'apps/web/styles/globals.css')).replace(/@import[^;]*;/g,'')
  const css=await postcss([tailwind(config)]).process((existsSync(themeFile)?read(themeFile):'')+globalCSS,{from:undefined})
  const fonts='@font-face{font-family:Inter;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:100 900}body{--font-inter:Inter;font-family:Inter,system-ui,sans-serif}'
  return {files,css:css.css+fonts,js:result.outputFiles[0].text}
}

export async function dubRenderer(root,pages){
  const active=pages.filter(s=>Object.hasOwn(checks,s.route))
  if(!active.length)throw Error('None of the supported Dub routes were found.')
  const compiled=await compile(root,active)
  return {
    kind:'component',fixture:true,include:s=>active.includes(s),
    async mount(tab,screen){
      // No services or remote assets. Use the checked-out route's own controls,
      // layout, styles, trial rules and copy with a consistent fixture account.
      await tab.setContent('<!doctype html><meta charset="utf-8"><body></body>')
      await tab.addStyleTag({content:compiled.css})
      await tab.addScriptTag({content:'window.route='+JSON.stringify(screen.route)+';window.screenIndex='+active.indexOf(screen)+';'+compiled.js})
      await tab.locator(checks[screen.route]).first().waitFor({state:'visible',timeout:3200})
      await tab.evaluate(()=>document.fonts.ready)
      if(screen.route==='/[slug]/links/folders'){
        await tab.getByText('Campaigns',{exact:true}).waitFor()
        if((await tab.locator('body').innerText()).includes('Viewing -'))throw Error('Invalid page index')
      }
      await tab.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    }
  }
}


export async function prepare(context){
  const {root,close}=materialize(context)
  try{return {...await dubRenderer(root,context.pages),close}}
  catch(error){close();throw error}
}
