import {options} from '../../model.mjs'
// Same actions for the workspace overview and the billing page.
export function notice(state,date,view='overview'){
  if(!state.workspace||state.actor==='guest'||!state.overdue)return ''
  const copy=state.actor==='owner'?'An invoice is overdue.':'Ask the workspace owner about the unpaid invoice.'
  const controls=options(state,date).filter(x=>['retry','payDebt','schedule'].includes(x.type))
  const buttons=controls.map(x=>'<button type="button" data-action="'+x.type+'">'+x.title+'</button>').join('')
  return '<section role="status" aria-label="Payment reminder">'+
     (view==='billing'?'<h2>Payment overdue</h2>':'')+'<p>'+copy+'</p>'+buttons+'</section>'
}
